import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const backendTarget = process.env.BLOG_PROXY_TARGET || 'http://127.0.0.1:8080'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler'
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replaceAll('\\', '/')
          if (normalized.includes('/node_modules/markdown-it') || normalized.includes('/node_modules/highlight.js')) {
            return 'markdown-vendor'
          }
          if (
            normalized.includes('/node_modules/vue/') ||
            normalized.includes('/node_modules/@vue/') ||
            normalized.includes('/node_modules/vue-router/') ||
            normalized.includes('/node_modules/pinia/')
          ) {
            return 'vue-vendor'
          }
          if (normalized.includes('/node_modules/element-plus/') || normalized.includes('/node_modules/@element-plus/')) {
            return 'element-plus'
          }
          if (
            normalized.includes('/node_modules/lodash-') ||
            normalized.includes('/node_modules/@popperjs/') ||
            normalized.includes('/node_modules/dayjs/') ||
            normalized.includes('/node_modules/axios/') ||
            normalized.includes('/node_modules/dompurify/')
          ) {
            return 'utils-vendor'
          }
          return undefined
        }
      }
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true
      }
    }
  }
})
