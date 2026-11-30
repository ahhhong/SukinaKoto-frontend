# 公开留言接口契约

本文档与后端 `MessageController` 保持一致。

## 1. 查询公开留言列表

- **请求**：`GET /api/messages`
- **响应**：

```json
{
  "code": 200,
  "msg": "success",
  "data": [
    {
      "id": "1",
      "content": "来小窝坐坐，留下一个脚印。",
      "createTime": "2026-11-30 18:00:00"
    }
  ]
}
```

## 2. 新增公开留言

- **请求**：`POST /api/messages`
- **请求体**：`{ "content": "1 到 120 个字符的留言正文" }`
- **限流**：同客户端 IP 频繁提交返回 HTTP `429` 及业务码 `42901`。
- **响应**：`Result<MessageVO>`，成功返回新保存的留言对象（正文已做防 XSS 转义）。
