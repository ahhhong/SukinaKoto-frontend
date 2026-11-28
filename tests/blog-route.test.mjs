import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildBlogListRoute,
  buildBlogPostRoute,
  formatDocumentTitle,
  parseBlogRoute
} from '../src/blog/route.mjs'
import { getPost, listCategories, listPosts } from '../src/blog/demo.mjs'

test('parseBlogRoute resolves poster, archive, pagination, category, and post routes', () => {
  assert.deepEqual(parseBlogRoute('blog'), {
    section: 'blog',
    archive: false,
    categoryId: null,
    page: 1,
    postId: null,
    trackPage: 'blog'
  })

  assert.deepEqual(parseBlogRoute('blog-content'), {
    section: 'blog',
    archive: true,
    categoryId: null,
    page: 1,
    postId: null,
    trackPage: 'blog-content'
  })

  assert.deepEqual(parseBlogRoute('blog-content/page/3'), {
    section: 'blog',
    archive: true,
    categoryId: null,
    page: 3,
    postId: null,
    trackPage: 'blog-content'
  })

  assert.deepEqual(parseBlogRoute('blog-content/category/2/page/4'), {
    section: 'blog',
    archive: true,
    categoryId: '2',
    page: 4,
    postId: null,
    trackPage: 'blog-content'
  })

  assert.deepEqual(parseBlogRoute('blog-content/post/demo-layout-note'), {
    section: 'blog',
    archive: true,
    categoryId: null,
    page: 1,
    postId: 'demo-layout-note',
    trackPage: 'blog-content'
  })
})

test('parseBlogRoute rejects non-blog hashes and malformed sub-routes', () => {
  assert.equal(parseBlogRoute('intro'), null)
  assert.equal(parseBlogRoute('h-1'), null)
  assert.equal(parseBlogRoute('blog-content/page/0'), null)
  assert.equal(parseBlogRoute('blog-content/page/abc'), null)
  assert.equal(parseBlogRoute('blog-content/post/%E0%A4%A'), null)
  assert.equal(parseBlogRoute('blog-content/unknown'), null)
})

test('buildBlogListRoute and buildBlogPostRoute normalize clean URLs', () => {
  assert.equal(buildBlogListRoute({ categoryId: null, page: 1 }), 'blog-content')
  assert.equal(buildBlogListRoute({ categoryId: null, page: 2 }), 'blog-content/page/2')
  assert.equal(buildBlogListRoute({ categoryId: '2', page: 1 }), 'blog-content/category/2')
  assert.equal(buildBlogListRoute({ categoryId: '2', page: 3 }), 'blog-content/category/2/page/3')
  assert.equal(buildBlogPostRoute('demo-first-post'), 'blog-content/post/demo-first-post')
  assert.equal(buildBlogPostRoute(null), 'blog-content')
})

test('formatDocumentTitle reflects section and loaded article title without conflict', () => {
  assert.equal(formatDocumentTitle({ pageIndex: 0 }), 'SukinaKoto')
  assert.equal(formatDocumentTitle({ pageIndex: 1 }), 'SukinaKoto')
  assert.equal(formatDocumentTitle({ pageIndex: 2 }), 'Blog - SukinaKoto')
  assert.equal(formatDocumentTitle({ pageIndex: 2, postTitle: '给小站留一盏灯' }), '给小站留一盏灯 - SukinaKoto')
  assert.equal(formatDocumentTitle({ pageIndex: 4 }), 'Works - SukinaKoto')
})

test('demo data supports categories, filtering, top badge, attachments, and neighbors', () => {
  const cats = listCategories()
  assert.equal(cats.length, 3)

  const all = listPosts(1, null, null)
  assert.equal(all.posts.length, 3)
  assert.equal(all.posts[0].isTop, true)
  assert.equal(typeof all.posts[0].viewCount, 'number')

  const filtered = listPosts(1, null, '2')
  assert.equal(filtered.posts.length, 1)
  assert.equal(filtered.posts[0].id, 'demo-layout-note')

  const detail = getPost('demo-layout-note')
  assert.equal(detail.prev?.id, 'demo-first-post')
  assert.equal(detail.next?.id, 'demo-after-rain')
  assert.equal(detail.attachments[0].fileSize, 1536)
})
