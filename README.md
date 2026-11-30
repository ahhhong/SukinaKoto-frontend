# SukinaKoto Frontend

个人小站 **SukinaKoto** 前端单页应用，包含前台沉浸式水墨导览门户、博客归档阅读、公开弹幕留言板及后台内容管理工作台。

## 技术栈

- **运行与构建**：Node.js >= 18 LTS（推荐 20+）、Vite 5
- **核心框架**：Vue 3.4（Composition API + `<script setup>`，纯 JavaScript + JSDoc）、Vue Router 4、Pinia 2
- **UI 与样式**：Element Plus 2.x、Sass（SCSS 模块化变量与 BEM 风格）
- **内容与工具**：Axios 1.x、markdown-it、highlight.js、DOMPurify（防 XSS 净化）、dayjs

## 功能概览

- **前台门户（Portal）**
  - 开屏序列帧揭幕、滚轮/触控滑页切换与水墨笔触卡片动效
  - 博客归档检索、分类筛选、分页浏览与阅读海报展示
  - Markdown 文章详情渲染、代码语法高亮、自动目录（TOC）导航及上下篇跳转
  - 弹幕式公开留言板与留言提交
  - 前台页面匿名访问统计自动上报
- **后台管理（Admin）**
  - 基于 Bearer JWT 的管理员登录、会话恢复与路由权限守卫（`permission.js`）
  - 站点访问统计看板（支持 7 / 30 / 90 天 PV/UV 趋势与页面分布）
  - 文章全生命周期管理（草稿、发布、下架、置顶、逻辑删除）
  - Markdown 在线编辑预览、封面设置与文章本地附件上传管理

## 目录结构

```text
Frontend
├── docs                  # 前后端接口契约说明文档
├── nginx                 # 生产环境 Nginx 反向代理与路由回退配置
├── public                # 纯静态资源（不经构建处理）
├── src
│   ├── api               # 接口封装层（analytics / auth / blog / message）
│   ├── assets            # 构建打包的静态图片与资源
│   ├── components        # 跨页面通用基础组件
│   ├── composables       # 组合式逻辑复用函数（useXxx）
│   ├── constants         # 业务枚举与全局错误码常量
│   ├── layout            # 前台门户布局（PortalLayout）与后台布局（AdminLayout）
│   ├── router            # Vue Router 4 路由表与鉴权路由守卫
│   ├── store             # Pinia 全局状态管理（管理员用户与 Token）
│   ├── styles            # 全局 SCSS 变量、重置样式与模块主题样式
│   ├── utils             # Axios 请求拦截封装、Token 存储、日期、水墨渲染与安全净化等工具
│   ├── views             # 页面视图（portal / admin / auth / error）
│   ├── App.vue
│   └── main.js
├── tests                 # Node 原生测试运行器的核心工具单元测试
├── .env.development      # 开发环境变量配置
├── .env.production       # 生产环境变量配置
├── .env.example          # 本地可选环境变量示例
└── vite.config.js        # Vite 构建分包与本地开发代理配置
```

## 常用命令

```bash
npm install            # 安装项目依赖
npm run dev            # 启动 Vite 本地开发服务（默认 http://localhost:5173）
npm run build          # 生产构建（产物输出至 dist/，含 Markdown 与 Element Plus 独立分包）
npm run preview        # 本地预览生产构建产物
npm run lint           # 运行 ESLint 代码规范检查（零警告要求）
npm test               # 运行核心工具函数单元测试
```

## 环境变量与本地联调

- 开发环境（[.env.development](.env.development)）与生产环境（[.env.production](.env.production)）统一使用 `VITE_APP_BASE_API=/api`，前端代码不硬编码后端域名与端口。
- 本地执行 `npm run dev` 时，[vite.config.js](vite.config.js) 默认将 `/api`（含媒体附件 `/api/media/...`）代理转发至 `http://127.0.0.1:8080`；如需指向其他后端地址，可在启动前设置环境变量 `BLOG_PROXY_TARGET`。
- **无后端演示模式**：
  - 未启动后端时，访问 `http://localhost:5173/blog/posts?blog=demo` 可预览内置博客演示数据。
  - 如需纯前端预览留言板弹幕，可参考 [.env.example](.env.example) 在本地新建 `.env.local`（已被 Git 忽略）并设置 `VITE_APP_MESSAGE_PREVIEW=true`。

## 生产部署

1. 执行 `npm run build` 生成 `dist/` 静态产物，部署至 Nginx 静态站点目录（默认 `/usr/share/nginx/hong-frontend`）。
2. 参考 [nginx/default.conf](nginx/default.conf) 配置站点：
   - `location ^~ /api/` 统一反向代理至后端 `8080` 服务，配置 `client_max_body_size 21m;` 支持 20 MB 附件上传，并传递真实客户端 IP 头（`X-Real-IP` / `X-Forwarded-For`）。
   - `location /` 配置 `try_files $uri $uri/ /index.html;` 支持 Vue Router 4 History 路由刷新回退。

## 接口契约文档

- [博客、认证与访问统计接口契约](docs/blog-api.md)
- [公开留言接口契约](docs/message-api.md)
