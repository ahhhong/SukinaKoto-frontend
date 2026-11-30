import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import '@/styles/index.scss'
import App from './App.vue'
import router from '@/router'
import { setupRouterPermission } from '@/router/permission'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
setupRouterPermission(router)
app.use(router)
app.use(ElementPlus)

app.mount('#app')
