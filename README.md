# SukinaKoto Frontend

个人小站 **SukinaKoto** 前端项目（基于 Vue 3 构建）。

## 环境要求

- Node.js >= 20
- npm

## 快速启动

1. **安装依赖**

```bash
npm install
```

2. **启动本地开发服务**

```bash
npm run serve
```

启动后访问 `http://localhost:8088`。

> 开发服务默认将 `/api/*` 与 `/media` 请求代理到本机后端 `http://127.0.0.1:8080`（可通过环境变量 `BLOG_PROXY_TARGET` 修改目标地址）。
> - 若未启动后端，可访问 `http://localhost:8088/?blog=demo#blog-content` 预览博客演示数据；
> - 如需纯前端预览留言板，可将 `.env.example` 复制为 `.env.local`，并将 `VUE_APP_MESSAGE_API_BASE_URL` 设为空值后重启服务。

## 其他常用命令

```bash
npm run build   # 生产环境打包（输出至 dist/，Nginx 配置参考 nginx/default.conf）
npm run lint    # 代码规范检查
npm test        # 运行单元测试
```

## 接口文档

- [博客与后台接口说明](docs/blog-api.md)
- [留言板接口约定](docs/message-api.md)
