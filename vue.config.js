const { defineConfig } = require('@vue/cli-service')

// 开发时默认连接本机后端，也可通过 BLOG_PROXY_TARGET 指向另一套后端环境。
const blogBackend = process.env.BLOG_PROXY_TARGET || 'http://127.0.0.1:8080'

module.exports = defineConfig({
  transpileDependencies: true,
  devServer: {
    port: 8088,
    // 将 API 和媒体路径转发到后端，浏览器使用开发站点的同源路径。
    proxy: {
      '/api/posts': { target: blogBackend },
      '/api/categories': { target: blogBackend },
      '/api/messages': { target: blogBackend },
      '/api/visits': { target: blogBackend },
      '/api/admin': { target: blogBackend },
      '/media': { target: blogBackend }
    }
  }
})
