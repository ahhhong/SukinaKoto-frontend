<template>
  <div class="portal-root" :aria-busy="isTransitioning ? 'true' : null">
    <IntroSection
      ref="introRef"
      :items="archiveCards"
      :current="activeCategory"
      :active="pageIndex === 0"
      :transitioning="isTransitioning"
      :failed="introStage.isFailed.value"
      :started="introStage.hasIntroStarted.value"
      @navigate="handleNavigateCategory"
      @skip="handleSkipIntro"
      @retry="introStage.retryLoad"
    />

    <main aria-label="正文">
      <ArchiveSection
        ref="archiveRef"
        :items="archiveCards"
        :current="activeCategory"
        :active="pageIndex === 1"
        :transitioning="isTransitioning"
        @navigate="handleNavigateCategory"
        @focus-card="activeCategory = $event"
      />

      <section
        id="blog"
        ref="blogSectionRef"
        class="slide slide--blog"
        tabindex="-1"
        aria-label="Blog 首页"
        :inert="pageIndex !== 2 || isTransitioning ? '' : null"
        :aria-hidden="pageIndex !== 2 ? 'true' : null"
      >
        <div ref="blogVisualRef" class="slide__visual slide__visual--blog">
          <BlogSection
            ref="blogPosterRef"
            :items="archiveCards"
            :active="pageIndex === 2 || isBlogLeaving"
            :busy="isTransitioning"
            :start-in-archive="isBlogArchiveAtEntry"
            :demo="isBlogDemo"
            :reduced="isReducedMotion"
            :post-id="blogPostId"
            :category-id="blogCategoryId"
            :list-page="blogListPage"
            @navigate="handleNavigateCategory"
            @back="handleReturnToArchive"
            @location="handleBlogLocation"
            @post="handleBlogPost"
            @list="handleBlogList"
            @post-title="blogPostTitle = $event"
          />
        </div>
      </section>

      <section
        id="works"
        ref="worksSectionRef"
        class="slide slide--blank"
        tabindex="-1"
        aria-label="Works 页面"
        :inert="pageIndex !== 3 || isTransitioning ? '' : null"
        :aria-hidden="pageIndex !== 3 ? 'true' : null"
      >
        <div ref="worksVisualRef" class="slide__visual">
          <PageSurface
            :items="archiveCards"
            current="works"
            :busy="isTransitioning"
            :surface="false"
            light
            @navigate="handleNavigateCategory"
          />
          <UnderConstruction />
          <IcpFooter light />
        </div>
      </section>

      <section
        id="me"
        ref="meSectionRef"
        class="slide slide--me"
        tabindex="-1"
        aria-label="Me 页面"
        :inert="pageIndex !== 4 || isTransitioning ? '' : null"
        :aria-hidden="pageIndex !== 4 ? 'true' : null"
      >
        <div ref="meVisualRef" class="slide__visual slide__visual--me">
          <MeSection
            :items="archiveCards"
            :active="pageIndex === 4"
            :busy="isTransitioning"
            @navigate="handleNavigateCategory"
            @back="handleReturnToArchive"
          />
        </div>
      </section>
    </main>

    <router-view />
    <div ref="maskRef" class="page-mask" aria-hidden="true"></div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageSurface from '@/components/PageSurface.vue'
import UnderConstruction from '@/components/UnderConstruction.vue'
import IcpFooter from '@/components/IcpFooter.vue'
import IntroSection from '@/views/portal/IntroSection.vue'
import ArchiveSection from '@/views/portal/ArchiveSection.vue'
import BlogSection from '@/views/portal/BlogSection.vue'
import MeSection from '@/views/portal/MeSection.vue'
import { useIntroStage } from '@/composables/useIntroStage'
import { usePortalPager } from '@/composables/usePortalPager'
import { buildArchiveCards } from '@/constants/blog'
import { buildBlogListPath, buildBlogPostPath, formatDocumentTitle, parseBlogPath } from '@/utils/blogRoute'

const route = useRoute()
const router = useRouter()
const archiveCards = buildArchiveCards(import.meta.env.BASE_URL)
const isBlogDemo = computed(() => route.query.blog === 'demo')

const introRef = ref(null)
const archiveRef = ref(null)
const blogSectionRef = ref(null)
const blogVisualRef = ref(null)
const blogPosterRef = ref(null)
const worksSectionRef = ref(null)
const worksVisualRef = ref(null)
const meSectionRef = ref(null)
const meVisualRef = ref(null)
const maskRef = ref(null)

let portalPager = null

const introStage = useIntroStage({
  onExitToArchive: () => {
    void portalPager?.navigatePortalPath('/archive', { whiteMask: true })
  },
  isIntroActive: () => portalPager?.pageIndex.value === 0,
  isReducedMotion: () => Boolean(portalPager?.isReducedMotion.value)
})

portalPager = usePortalPager({
  route,
  router,
  archiveCards,
  isBlogDemo,
  refs: {
    introRef,
    archiveRef,
    blogSectionRef,
    blogVisualRef,
    blogPosterRef,
    worksSectionRef,
    worksVisualRef,
    meSectionRef,
    meVisualRef,
    maskRef
  },
  introStage
})

const {
  pageIndex,
  activeCategory,
  isTransitioning,
  isReducedMotion,
  isBlogArchiveAtEntry,
  isBlogLeaving,
  blogPostId,
  blogCategoryId,
  blogListPage,
  blogPostTitle
} = portalPager

function handleNavigateCategory(id) {
  if (id === 'backend') {
    void router.push('/admin/dashboard')
    return
  }
  const card = archiveCards.find((item) => item.id === id)
  if (card) {
    void portalPager.navigatePortalPath(card.path)
  }
}

function handleReturnToArchive() {
  void portalPager.navigatePortalPath('/archive')
}

function handleSkipIntro() {
  if (portalPager.isPagerBusy() || portalPager.getPagerIndex() !== 0) {
    return
  }
  introStage.markStarted()
  introStage.stopPlayback()
  void portalPager.navigatePortalPath('/archive')
}

function handleBlogLocation(locationKey) {
  if (portalPager.getPagerIndex() !== 2 || portalPager.isPagerBusy()) {
    return
  }
  if (locationKey === 'blog-content' && parseBlogPath(route.path)?.archive) {
    return
  }
  if (locationKey === 'blog') {
    blogPostId.value = null
    blogPostTitle.value = ''
  }
  const nextPath = locationKey === 'blog-content' ? portalPager.getLastBlogListPath() : '/blog'
  if (route.path !== nextPath) {
    void router.push({ path: nextPath, query: isBlogDemo.value ? { blog: 'demo' } : undefined })
  }
  portalPager.trackPortalPage(locationKey)
}

function handleBlogPost(id) {
  blogPostId.value = id || null
  if (!id) {
    blogPostTitle.value = ''
  }
  const nextPath = id ? buildBlogPostPath(id) : portalPager.getLastBlogListPath()
  void router.push({ path: nextPath, query: isBlogDemo.value ? { blog: 'demo' } : undefined })
}

function handleBlogList({ categoryId = null, pageNum = 1 } = {}) {
  blogPostId.value = null
  blogPostTitle.value = ''
  blogCategoryId.value = categoryId
  blogListPage.value = pageNum
  const nextPath = buildBlogListPath({ categoryId, pageNum })
  portalPager.setLastBlogListPath(nextPath)
  void router.push({ path: nextPath, query: isBlogDemo.value ? { blog: 'demo' } : undefined })
}

watch([() => route.meta.title, blogPostTitle], ([routeTitle, postTitle]) => {
  document.title = formatDocumentTitle({ routeTitle: String(routeTitle || ''), postTitle })
})

watch(
  () => route.path,
  (nextPath) => {
    void portalPager.syncVisualToPath(nextPath)
  }
)
</script>

<style lang="scss" scoped>
.slide {
  position: relative;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: #000;

  &:focus {
    outline: none;
  }
}

.slide--one,
.slide--blank {
  background: #fff;
}

.slide--blog,
.slide--me {
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.slide--blog {
  background: #12172c;
}

.slide--me {
  background: #0c0e20;
}

.slide__visual {
  position: absolute;
  inset: 0;
}

.slide__visual--blog,
.slide__visual--me {
  position: relative;
}

.page-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: #000;
  opacity: 0;
  pointer-events: none;
}
</style>
