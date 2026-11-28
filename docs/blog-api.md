# Blog API

公开列表和详情使用 JSON。MySQL 的 `BIGINT` ID 在 JSON 中以字符串表示。时间使用 UTC ISO 8601。服务端用会话 Cookie 验证管理请求，前端通过同源地址访问 API 和媒体。

## 公开接口

| 方法与路径 | 返回 |
| --- | --- |
| `GET /api/categories` | `{ categories: [{ id, name, sort }] }` |
| `GET /api/posts` | `{ posts, pagination }`，仅包含已发布文章 |
| `GET /api/posts/{id}` | `{ post }`，已发布文章的详情 |
| `GET /media/{id}` | 文件内容，访客可访问已发布文章的附件 |

文章列表接受 `page`（默认 1）、`pageSize`（默认 20，最大 100）和可选 `categoryId`。分页信息包含 `page`、`pageSize`、`total`。文章先按置顶、再按发布时间倒序。草稿和下架文章的公开详情返回 `404`。

列表每项包含 `id`、`title`、`summary`、`coverUrl`、`categoryId`、`categoryName`、`viewCount`、`isTop` 和 `publishedAt`。详情增加 `contentMarkdown`、`attachments`（含 `fileSize`）以及按发布时间倒序计算的相邻已发布文章 `prev`、`next`（`{ id, title }` 或 `null`）。访问详情会累计一次阅读量。

```json
{
  "post": {
    "id": "1",
    "title": "第一篇文章",
    "summary": "博客上线了",
    "coverUrl": null,
    "categoryId": "1",
    "categoryName": "随笔",
    "viewCount": 1,
    "isTop": false,
    "publishedAt": "2026-11-26T02:00:00Z",
    "contentMarkdown": "## 开始\n\n这是一篇 Markdown 文章。",
    "attachments": [],
    "prev": null,
    "next": null
  }
}
```

## 管理接口

管理员由 MySQL 的 sys_user 表管理，后端用 BCrypt 校验密码。前端登录页会在打开时查询已有会话，并通过同源 Cookie 保持登录。

| 方法与路径 | 请求和返回 |
| --- | --- |
| `POST /api/admin/session` | 发送 `{ username, password }`。返回 `{ user: { username }, csrfToken }`，并设置会话 Cookie。 |
| `GET /api/admin/session` | 取当前会话，返回同样的 JSON。 |
| `DELETE /api/admin/session` | 退出，返回 `204`。 |
| `GET /api/admin/posts` | 查管理列表，可额外按 `status` 筛选，按修改时间倒序。 |
| `GET /api/admin/posts/{id}` | 取详情，包含 Markdown 和附件信息。 |
| `POST /api/admin/posts` | 创建草稿，返回 `201` 和 `{ post }`。 |
| `PATCH /api/admin/posts/{id}` | 提交需要更新的字段，返回 `{ post }`。 |
| `DELETE /api/admin/posts/{id}` | 永久删除文章及其关联附件，返回 `204`。 |
| `POST /api/admin/posts/{id}/attachments` | 通过 `multipart/form-data` 的 `file` 字段上传单个文件。返回 `201` 和 `{ attachment: { id, fileName, url, fileSize } }`。 |

登录后的管理写请求需要 `X-CSRF-Token` 请求头。创建文章需要 `title`，可提交 `summary`、`contentMarkdown`、`categoryId`、`isTop`。省略分类时采用第一项分类。上传后可把返回的 `url` 写入 Markdown；也可用 `PATCH` 将当前文章附件设为 `coverUrl`，传 `null` 清除封面。

`status` 支持 `draft`、`published` 和 `archived`。通过 `PATCH` 改为 `published` 即发布，发布时正文必填。已发布的文章编辑后保留发布时间，下架后重新发布会取得新时间。管理响应额外包含 `status`、`createdAt`、`updatedAt`。附件大小上限为 20 MB。

失败响应格式为 `{ error: { code, message } }`。常见状态为 `400`（参数错误）、`401`（登录失败或无会话）、`403`（CSRF 校验失败）、`404`（资源不可用）、`413`（附件过大）和 `422`（字段校验失败）。
