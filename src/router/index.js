import { createRouter, createWebHistory } from 'vue-router'
import { ADMIN_ROLE } from '@/store/user'

const routes = [
  {
    path: '/',
    name: 'PortalRoot',
    component: () => import('@/layout/PortalLayout.vue'),
    meta: { title: 'SukinaKoto', requiresAuth: false },
    children: [
      {
        path: '',
        name: 'PortalIntro',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'SukinaKoto', requiresAuth: false, section: 'intro' }
      },
      {
        path: 'archive',
        name: 'PortalArchive',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'SukinaKoto', requiresAuth: false, section: 'content-one' }
      },
      {
        path: 'blog',
        name: 'PortalBlog',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Blog', requiresAuth: false, section: 'blog' }
      },
      {
        path: 'blog/posts',
        name: 'PortalBlogPosts',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Blog', requiresAuth: false, section: 'blog' }
      },
      {
        path: 'blog/posts/page/:pageNum(\\d+)',
        name: 'PortalBlogPostsPage',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Blog', requiresAuth: false, section: 'blog' }
      },
      {
        path: 'blog/posts/category/:categoryId',
        name: 'PortalBlogCategory',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Blog', requiresAuth: false, section: 'blog' }
      },
      {
        path: 'blog/posts/category/:categoryId/page/:pageNum(\\d+)',
        name: 'PortalBlogCategoryPage',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Blog', requiresAuth: false, section: 'blog' }
      },
      {
        path: 'blog/posts/:id',
        name: 'PortalBlogDetail',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Blog', requiresAuth: false, section: 'blog' }
      },
      {
        path: 'works',
        name: 'PortalWorks',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Works', requiresAuth: false, section: 'works' }
      },
      {
        path: 'me',
        name: 'PortalMe',
        component: () => import('@/views/portal/PortalRouteStub.vue'),
        meta: { title: 'Me', requiresAuth: false, section: 'me' }
      }
    ]
  },
  {
    path: '/login',
    name: 'AdminLogin',
    component: () => import('@/views/auth/AdminLogin.vue'),
    meta: { title: '后台登录', requiresAuth: false }
  },
  {
    path: '/admin',
    component: () => import('@/layout/AdminLayout.vue'),
    redirect: '/admin/dashboard',
    meta: { title: '后台管理', requiresAuth: true, roles: [ADMIN_ROLE] },
    children: [
      {
        path: 'dashboard',
        name: 'AdminDashboard',
        component: () => import('@/views/admin/AdminDashboard.vue'),
        meta: { title: '访问仪表盘', requiresAuth: true, roles: [ADMIN_ROLE] }
      },
      {
        path: 'posts',
        name: 'AdminPostList',
        component: () => import('@/views/admin/AdminPostList.vue'),
        meta: { title: '博客管理', requiresAuth: true, roles: [ADMIN_ROLE] }
      },
      {
        path: 'posts/new',
        name: 'AdminPostCreate',
        component: () => import('@/views/admin/AdminPostEditor.vue'),
        meta: { title: '新建文章', requiresAuth: true, roles: [ADMIN_ROLE] }
      },
      {
        path: 'posts/:id/edit',
        name: 'AdminPostEdit',
        component: () => import('@/views/admin/AdminPostEditor.vue'),
        meta: { title: '编辑文章', requiresAuth: true, roles: [ADMIN_ROLE] }
      }
    ]
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/ForbiddenView.vue'),
    meta: { title: '无访问权限', requiresAuth: false }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

export default router
