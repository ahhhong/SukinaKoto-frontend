# 博客、认证与访问统计前后端接口契约

本文档与后端重构后的控制器（`BlogController`、`SysLoginController`、`SiteAnalyticsController`）保持严格一致。

## 1. 通用约定

- **统一前缀**：`/api`（前端 Axios `baseURL` 固定为 `/api`），后台接口以 `/api/admin` 开头。
- **统一响应体**：`{ "code": 200, "msg": "success", "data": ... }`。`code === 200` 为成功。
- **分页入参 / 出参**：入参 `pageNum`（从 1 开始，默认 1）、`pageSize`（默认 10，最大 100）；出参 `{ total, records }`。
- **序列化规范**：所有 `Long` 字段（含 `id`、`categoryId`、`viewCount`、`fileSize`、`total`、`views`、`visitors`、`expiresIn`）序列化为字符串；时间统一为 `yyyy-MM-dd HH:mm:ss`（GMT+8）。
- **鉴权方式**：后台管理接口与草稿附件读取通过请求头 `Authorization: Bearer <token>` 鉴权。

## 2. 认证接口（`SysLoginController`）

| 方法 | 路径 | 说明 | 入参 / 出参 `data` |
|---|---|---|---|
| POST | `/api/admin/login` | 管理员登录（白名单） | 入参 `{ username, password }`；出参 `{ token, tokenType, expiresIn, user: { id, username } }` |
| GET | `/api/admin/session` | 获取当前管理员信息 | 出参 `{ id, username }` |
| DELETE | `/api/admin/session` | 退出登录并拉黑令牌 | 出参 `null` |

## 3. 博客与附件接口（`BlogController`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/categories` | 查询公开分类列表 `CategoryVO[]` |
| GET | `/api/posts` | 分页查询公开文章摘要 `PageResult<PublicPostSummaryVO>` |
| GET | `/api/posts/{id}` | 查询公开文章详情 `PublicPostDetailVO`（计阅读量） |
| GET | `/api/admin/posts` | 后台分页查询全部状态文章 `PageResult<AdminPostSummaryVO>` |
| GET | `/api/admin/posts/{id}` | 后台查询文章完整详情 `AdminPostDetailVO` |
| POST | `/api/admin/posts` | 后台新增文章草稿（`ArticleCreateDTO`） |
| PUT | `/api/admin/posts/{id}` | 后台全量更新文章（`ArticleUpdateDTO`：含 `title, summary, contentMarkdown, coverUrl, categoryId, isTop, status`） |
| DELETE | `/api/admin/posts/{id}` | 后台逻辑删除文章 |
| POST | `/api/admin/posts/{id}/attachments` | 上传文章附件（`multipart/form-data`，字段 `file`，最大 20 MB） |
| GET | `/api/media/{id}` | 预览或下载附件二进制流（草稿附件需携带 Bearer Token） |

## 4. 访问统计接口（`SiteAnalyticsController`）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/visits` | 上报前台页面匿名访问 `{ page, visitorId }` |
| GET | `/api/admin/analytics?days=7` | 查询访问统计看板 `DashboardVO`（`days` 支持 7 / 30 / 90） |
