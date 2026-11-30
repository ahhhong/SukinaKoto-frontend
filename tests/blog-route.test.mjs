import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildBlogListPath,
  buildBlogPostPath,
  formatDocumentTitle,
  parseBlogPath,
  resolveLegacyHashToPath
} from '../src/utils/blogRoute.js'
import { getDemoPost, listDemoCategories, pageDemoPosts } from '../src/utils/blogDemo.js'

test('parseBlogPath resolves poster, archive, pagination, category, and post routes', () => {
  assert.deepEqual(parseBlogPath('/blog'), {
    section: 'blog',
    archive: false,
    categoryId: null,
    pageNum: 1,
    postId: null,
    trackPage: 'blog'
  })

  assert.deepEqual(parseBlogPath('/blog/posts'), {
    section: 'blog',
    archive: true,
    categoryId: null,
    pageNum: 1,
    postId: null,
    trackPage: 'blog-content'
  })

  assert.deepEqual(parseBlogPath('/blog/posts/page/3'), {
    section: 'blog',
    archive: true,
    categoryId: null,
    pageNum: 3,
    postId: null,
    trackPage: 'blog-content'
  })

  assert.deepEqual(parseBlogPath('/blog/posts/category/2/page/4'), {
    section: 'blog',
    archive: true,
    categoryId: '2',
    pageNum: 4,
    postId: null,
    trackPage: 'blog-content'
  })

  assert.deepEqual(parseBlogPath('/blog/posts/demo-layout-note'), {
    section: 'blog',
    archive: true,
    categoryId: null,
    pageNum: 1,
    postId: 'demo-layout-note',
    trackPage: 'blog-content'
  })
})

test('parseBlogPath rejects non-blog paths and malformed sub-routes', () => {
  assert.equal(parseBlogPath('/'), null)
  assert.equal(parseBlogPath('/archive'), null)
  assert.equal(parseBlogPath('/blog/posts/page/0'), null)
  assert.equal(parseBlogPath('/blog/posts/page/abc'), null)
  assert.equal(parseBlogPath('/blog/posts/%E0%A4%A'), null)
})

test('buildBlogListPath, buildBlogPostPath, and resolveLegacyHashToPath normalize clean URLs', () => {
  assert.equal(buildBlogListPath({ categoryId: null, pageNum: 1 }), '/blog/posts')
  assert.equal(buildBlogListPath({ categoryId: null, pageNum: 2 }), '/blog/posts/page/2')
  assert.equal(buildBlogListPath({ categoryId: '2', pageNum: 1 }), '/blog/posts/category/2')
  assert.equal(buildBlogListPath({ categoryId: '2', pageNum: 3 }), '/blog/posts/category/2/page/3')
  assert.equal(buildBlogPostPath('demo-first-post'), '/blog/posts/demo-first-post')
  assert.equal(buildBlogPostPath(null), '/blog/posts')

  assert.equal(resolveLegacyHashToPath('#content-one'), '/archive')
  assert.equal(resolveLegacyHashToPath('#blog-content/post/12'), '/blog/posts/12')
  assert.equal(resolveLegacyHashToPath('#blog-content/category/2/page/3'), '/blog/posts/category/2/page/3')
  assert.equal(resolveLegacyHashToPath('#backend-login'), '/admin/dashboard')
})

test('formatDocumentTitle reflects route title and loaded article title without conflict', () => {
  assert.equal(formatDocumentTitle({ routeTitle: 'SukinaKoto' }), 'SukinaKoto')
  assert.equal(formatDocumentTitle({ routeTitle: 'Blog' }), 'Blog - SukinaKoto')
  assert.equal(formatDocumentTitle({ routeTitle: 'Blog', postTitle: '给小站留一盏灯' }), '给小站留一盏灯 - SukinaKoto')
  assert.equal(formatDocumentTitle({ routeTitle: 'Works' }), 'Works - SukinaKoto')
})

test('demo data matches backend PageResult and VO string serialization contracts', () => {
  const categories = listDemoCategories()
  assert.equal(categories.length, 3)

  const all = pageDemoPosts({ pageNum: 1 })
  assert.equal(all.total, '3')
  assert.equal(all.records.length, 3)
  assert.equal(all.records[0].isTop, true)
  assert.equal(typeof all.records[0].viewCount, 'string')

  const filtered = pageDemoPosts({ pageNum: 1, categoryId: '2' })
  assert.equal(filtered.records.length, 1)
  assert.equal(filtered.records[0].id, 'demo-layout-note')

  const detail = getDemoPost('demo-layout-note')
  assert.equal(detail.prev?.id, 'demo-first-post')
  assert.equal(detail.next?.id, 'demo-after-rain')
  assert.equal(detail.attachments[0].fileSize, '1536')
})
