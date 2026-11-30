import { PUBLIC_BLOG_PAGE_SIZE } from '../constants/blog.js'

const demoCategories = [
  { id: '1', name: '随笔', sort: 1 },
  { id: '2', name: '开发笔记', sort: 2 },
  { id: '3', name: '日常', sort: 3 }
]

const demoArticles = [
  {
    id: 'demo-first-post',
    title: '给小站留一盏灯',
    categoryId: '1',
    categoryName: '随笔',
    isTop: true,
    viewCount: '128',
    publishedAt: '2026-11-27 16:00:00',
    summary: '搬出旧笔记，把散在各处的照片和想法放进同一个地方。',
    contentMarkdown: `有个文件夹叫「以后再整理」，里面有一张雨后的街景、两份写了一半的读书笔记，还有一段忘了当初为什么抄下来的歌词。换电脑的时候，我总会先把这个文件夹拷过去。

做小站是为了给这些东西一个放得久一点的地方。我先挑了三份手边的材料：

- 一张当时喜欢、现在还能想起是在哪拍的照片。
- 一个修了几次才弄明白的界面问题。
- 一段值得留到下个季节再读的日记。

> 把零散的片段认真排好版，本身就像重新整理了一遍当时的心情。

## 从最近的一张照片写起

照片里没有人，只有楼下便利店的招牌。拍它是因为那天回家晚，过了路口才看见整排店铺还亮着这一家。店员在收门口的伞架，雨水沿着塑料底盘慢慢往外流。

### 留住当时的光线

如果只看缩略图，很容易忽略招牌底下那一点暖色反光。放在全屏黑底的页面里，暗部才慢慢显出来。

## 接下来慢慢补齐的事

写到这里才发现，真正舍不得忘记的是那天站在路口多看了一会儿。之后打算按月把旧草稿搬过来，不急着凑字数，写完一篇算一篇。`
  },
  {
    id: 'demo-layout-note',
    title: '让编辑区的滚动条待在里面',
    categoryId: '2',
    categoryName: '开发笔记',
    isTop: false,
    viewCount: '86',
    publishedAt: '2026-11-22 16:00:00',
    summary: '记一次 Flex 布局排查。内容一变长，底部按钮就被挤出了窗口。',
    attachments: [
      {
        id: 'demo-att-1',
        fileName: 'flex-scroll-checklist.txt',
        url: 'https://developer.mozilla.org/zh-CN/docs/Web/CSS/CSS_flexible_box_layout',
        fileSize: '1536'
      }
    ],
    contentMarkdown: `文章编辑器分成工具栏、正文和底部操作三块。测试时只写了两句话，一切正常。把一篇长文粘进去以后，「保存」突然移到了窗口外面。

## 从哪一层开始撑高

工具栏和底部操作都是固定高度，所以我先在开发者工具里看正文的尺寸。虽然已经设了滚动属性，外面那层 Flex 子项还是随着内容一起撑高，正文一直没有溢出。

默认情况下 Flex 子项的 \`min-height\` 是 \`auto\`，也就是至少等于内容高度。

## 最小修复代码

给需要独立滚动的那一层显式加上 \`min-height: 0\`，允许它收缩到父容器剩余空间以内：

~~~css
.editor {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.editor__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
~~~

这里的百分比高度依赖外层提供可解析的高度。正文允许缩小后，超出的部分就会在正文里滚动，底部按钮也留在原位。

### 顺手核对常见属性

| 场景 | 关键声明 | 作用 |
| --- | --- | --- |
| 纵向分栏滚动 | \`min-height: 0\` | 允许子项小于内容最小高度 |
| 横向网格卡片 | \`min-width: 0\` | 防止超长文本撑破列宽 |
| 超长连续字符 | \`overflow-wrap: anywhere\` | 在任意断点安全折行 |

---

## 回归验证

我用空文档、一篇长文和一个超长链接又走了一遍。最后一种还需要额外处理换行，这个问题留在了正文的排版样式里。`
  },
  {
    id: 'demo-after-rain',
    title: '雨停之后，走一条远路回家',
    categoryId: '3',
    categoryName: '日常',
    isTop: false,
    viewCount: '54',
    publishedAt: '2026-11-16 16:00:00',
    summary: '从书店沿河多走二十分钟，回家时纸袋底下已经软了。',
    contentMarkdown: `离开书店时，檐口还在滴水。我把书夹在胳膊下面，沿河往前走。步道上积了几处水，骑车的人经过就绕一下，车铃隔很远还能听见。

昨天河边的银杏树下还是干的。今天叶子被雨压在石砖上，扫帚过去也带不起来。一个小孩蹲在地上，用带尖的树枝把它们一片片挑开。他妈妈在前面等，手里拿着他还没穿上的外套。

走到桥下我又打开纸袋看了一眼。书角是干的，书签从第二章滑到了最后几页。回家以后我重新翻到第二章，顺手在书签背面记下了日期。`
  }
]

function toSummary({ id, title, categoryId, categoryName, isTop, viewCount, publishedAt, summary }) {
  return { id, title, categoryId, categoryName, isTop, viewCount, publishedAt, summary, coverUrl: null }
}

/** 查询演示分类列表 */
export function listDemoCategories() {
  return demoCategories.map((item) => ({ ...item }))
}

/**
 * 分页查询演示文章列表，结构与后端 PageResult<PublicPostSummaryVO> 一致。
 * @param {{ pageNum?: number, pageSize?: number, categoryId?: string | null }} [query]
 */
export function pageDemoPosts({ pageNum = 1, pageSize = PUBLIC_BLOG_PAGE_SIZE, categoryId = null } = {}) {
  const offset = (pageNum - 1) * pageSize
  const filtered = demoArticles
    .filter((item) => !categoryId || item.categoryId === categoryId)
    .sort((a, b) => Number(b.isTop) - Number(a.isTop) || b.publishedAt.localeCompare(a.publishedAt))
    .map(toSummary)

  return {
    total: String(filtered.length),
    records: filtered.slice(offset, offset + pageSize)
  }
}

/**
 * 查询演示文章详情，结构与后端 PublicPostDetailVO 一致。
 * @param {string} id 演示文章 ID
 */
export function getDemoPost(id) {
  const index = demoArticles.findIndex((item) => item.id === id)
  if (index < 0) {
    throw new Error('文章不存在或已下架')
  }
  const article = demoArticles[index]
  const prev = index > 0 ? { id: demoArticles[index - 1].id, title: demoArticles[index - 1].title } : null
  const next =
    index < demoArticles.length - 1 ? { id: demoArticles[index + 1].id, title: demoArticles[index + 1].title } : null
  return {
    ...article,
    coverUrl: null,
    attachments: article.attachments ?? [],
    prev,
    next
  }
}
