# Blog 与后台管理 API 请求设计

以同源 `/api` 为示例前缀。公开接口用于 Blog 归档和文章详情，管理接口用于管理员会话和文章管理。带请求体的请求使用 `Content-Type: application/json`，有响应体的成功响应返回 JSON。

## 公开接口

| 方法 | 路径 | 请求参数 | 成功响应 |
| --- | --- | --- | --- |
| `GET` | `/api/posts` | 可选查询参数 `page`、`pageSize` | `200`，返回 `{ posts, pagination }` |
| `GET` | `/api/posts/{id}` | 路径参数 `id` | `200`，返回 `{ post }` |

`page` 默认为 `1`，`pageSize` 默认 `20`、最大 `100`，两者均为正整数。`pagination` 包含 `page`、`pageSize`、`total`，其中 `total` 是符合条件的文章总数。空列表返回 `posts: []`。公开列表只包含已发布文章，按 `publishedAt` 降序。草稿、已撤回或已删除文章的公开详情返回 `404`。

公开列表每项包含 `id`、`title`、`summary`、`publishedAt`。详情增加 `content`。`id` 为稳定字符串，时间使用带时区的 ISO 8601 格式。

```json
{
  "post": {
    "id": "post_001",
    "title": "第一篇文章",
    "summary": "关于这篇文章的简短介绍。",
    "content": "第一段。\n\n第二段。",
    "publishedAt": "2026-11-24T10:00:00+08:00"
  }
}
```

## 后台会话

| 方法 | 路径 | 请求参数 | 成功响应 |
| --- | --- | --- | --- |
| `POST` | `/api/admin/session` | 请求体 `{ "username": "…", "password": "…" }` | `200`，返回 `{ user: { username }, csrfToken }` 并通过 `Set-Cookie` 建立会话 |
| `GET` | `/api/admin/session` | 会话 Cookie | `200`，返回 `{ user: { username }, csrfToken }` |
| `DELETE` | `/api/admin/session` | 会话 Cookie 和 `X-CSRF-Token` | `204`，空响应 |

前端对同源管理请求使用 `credentials: 'same-origin'`，浏览器携带会话 Cookie。登录与获取会话返回的 `csrfToken` 随后用于管理写请求的 `X-CSRF-Token` 请求头。登录失败或会话到期返回 `401`，权限不足返回 `403`。公开文章接口无需登录。

## 后台文章管理

| 方法 | 路径 | 请求参数 | 成功响应 |
| --- | --- | --- | --- |
| `GET` | `/api/admin/posts` | 可选查询参数 `page`、`pageSize`、`status` | `200`，返回 `{ posts, pagination }` |
| `GET` | `/api/admin/posts/{id}` | 路径参数 `id` | `200`，返回 `{ post }` |
| `POST` | `/api/admin/posts` | 请求体 `{ title, summary, content }`，请求头 `Idempotency-Key` | `201`，返回 `{ post }`，状态为 `draft` |
| `PATCH` | `/api/admin/posts/{id}` | 请求体为需修改的字段，请求头 `If-Match` | `200`，返回更新后的 `{ post }` |
| `DELETE` | `/api/admin/posts/{id}` | 路径参数 `id`，请求头 `If-Match` | `204`，空响应 |

管理列表沿用公开列表的分页参数，按 `updatedAt` 降序，省略 `status` 时查询全部文章。管理列表每项包含 `id`、`title`、`summary`、`status`、`version`、`updatedAt`、`publishedAt`。管理详情和写入响应增加 `content`。当前未发布时 `publishedAt` 为 `null`，`version` 在每次更新后递增。

| 字段 | 请求规则 |
| --- | --- |
| `title` | 创建时必填，去除首尾空白后为 1–120 个字符 |
| `summary` | 最长 300 个字符，可传空字符串 |
| `content` | 最长 50,000 个字符，使用纯文本并保留换行，发布时必填 |
| `status` | `draft` 或 `published`。新建时默认为 `draft`，使用 `PATCH` 变更 |

字符限制按前端 `String.length` 计算。新建时 `summary` 和 `content` 可以省略，默认为空字符串。`PATCH` 至少传一个要修改的字段，省略字段沿用原值。将 `status` 改为 `published` 即发布，也可在同一次请求中更新正文。改为 `draft` 即撤回。编辑已发布文章保留原发布时间，撤回后重新发布使用新时间。

管理详情、创建和更新的响应头返回 `ETag`，其值为带双引号的 `version`，如 `"3"`。更新和删除请求的 `If-Match` 使用最近一次读取或保存拿到的 `ETag`。

```http
PATCH /api/admin/posts/post_001
Content-Type: application/json
X-CSRF-Token: <csrfToken>
If-Match: "3"

{"status":"published"}
```

新建草稿时，前端为每次新建操作生成一个 `Idempotency-Key`。同一请求超时重试时复用原键和原请求体，已成功的请求返回原创建结果。同一个键对应不同请求体时返回 `409`。更新和删除时若 `If-Match` 已过期，返回 `412`，前端重新获取文章后再决定是否提交。

## 失败响应

失败响应使用 `{ "error": { "code": "…", "message": "…" } }`。前端可按 HTTP 状态和 `code` 区分错误。登录失败的 `code` 为 `INVALID_CREDENTIALS`，未登录或会话到期为 `SESSION_REQUIRED`，文章版本冲突为 `POST_VERSION_MISMATCH`。

| 状态 | 约定 |
| --- | --- |
| `400` | 请求体格式或查询参数错误 |
| `401` | 账号密码错误，或管理会话已失效 |
| `403` | 权限不足，或 CSRF 令牌校验失败 |
| `404` | 文章不存在，或公开访问时文章不可用 |
| `409` | 新建请求的幂等键已被另一份请求体使用 |
| `412` | 文章版本已变化 |
| `422` | 文章字段未通过校验，例如发布时正文为空 |
| `429` | 请求过于频繁 |
| `5xx` | 服务暂时不可用 |
