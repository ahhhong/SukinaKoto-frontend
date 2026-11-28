<template>
  <section aria-labelledby="admin-dashboard-heading" :aria-busy="loading">
    <div class="admin-heading">
      <h2 id="admin-dashboard-heading" tabindex="-1">访问仪表盘</h2>
      <div class="admin-actions">
        <select v-model.number="days" class="admin-input" aria-label="统计时间范围">
          <option :value="7">最近 7 天</option>
          <option :value="30">最近 30 天</option>
          <option :value="90">最近 90 天</option>
        </select>
        <button type="button" class="admin-button" :disabled="loading" @click="refresh++">刷新</button>
      </div>
    </div>

    <div v-if="error" class="admin-card admin-empty">
      <p class="admin-error" role="alert">{{ error }}</p>
      <button type="button" class="admin-button" @click="refresh++">重试</button>
    </div>
    <p v-else-if="loading" class="admin-card admin-empty" role="status">正在加载访问数据…</p>
    <template v-else-if="data">
      <dl class="analytics-metrics">
        <div class="admin-card analytics-metric analytics-metric--primary">
          <dt>浏览量</dt>
          <dd>{{ formatNumber(data.views) }}</dd>
        </div>
        <div class="admin-card analytics-metric">
          <dt>独立访客</dt>
          <dd>{{ formatNumber(data.visitors) }}</dd>
        </div>
        <div class="admin-card analytics-metric">
          <dt>日均浏览量</dt>
          <dd>{{ formatNumber(data.views / data.daily.length) }}</dd>
        </div>
      </dl>

      <div class="analytics-panels">
        <section class="admin-card analytics-panel" aria-labelledby="analytics-trend-heading">
          <div class="analytics-panel__heading">
            <h3 id="analytics-trend-heading">访问趋势</h3>
            <div class="analytics-toggle" role="group" aria-label="趋势指标">
              <button type="button" :aria-pressed="metric === 'views'" @click="metric = 'views'">浏览量</button>
              <button type="button" :aria-pressed="metric === 'visitors'" @click="metric = 'visitors'">独立访客</button>
            </div>
          </div>

          <div class="analytics-chart" aria-hidden="true">
            <div class="analytics-chart__scale">
              <span v-for="tick in ticks" :key="tick">{{ formatNumber(tick) }}</span>
            </div>
            <div class="analytics-chart__plot">
              <div class="analytics-chart__grid"><span v-for="tick in ticks" :key="tick"></span></div>
              <div class="analytics-chart__bars" :class="{ 'analytics-chart__bars--dense': days > 30 }">
                <span v-for="day in data.daily" :key="day.date" class="analytics-chart__bar"
                      :style="{ '--height': `${100 * day[metric] / ticks[0]}%` }"
                      :title="`${day.date} · ${formatNumber(day[metric])}`"></span>
              </div>
            </div>
            <div class="analytics-chart__dates">
              <span v-for="day in chartDates" :key="day.date">{{ formatDay(day.date) }}</span>
            </div>
          </div>

          <details class="analytics-details">
            <summary>每日数据</summary>
            <div class="analytics-details__body" tabindex="0" role="region" aria-label="每日访问数据">
              <table>
                <thead><tr><th scope="col">日期</th><th scope="col">浏览量</th><th scope="col">独立访客</th></tr></thead>
                <tbody>
                  <tr v-for="day in data.daily" :key="day.date">
                    <th scope="row"><time :datetime="day.date">{{ day.date }}</time></th>
                    <td>{{ formatNumber(day.views) }}</td>
                    <td>{{ formatNumber(day.visitors) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section class="admin-card analytics-panel" aria-labelledby="analytics-pages-heading">
          <div class="analytics-panel__heading"><h3 id="analytics-pages-heading">页面排行</h3></div>
          <p v-if="!data.pages.length" class="admin-empty">这段时间暂无访问记录</p>
          <ol v-else class="analytics-ranking" aria-label="按浏览量排序">
            <li v-for="page in data.pages" :key="page.page">
              <div><span>{{ pageLabels[page.page] || page.page }}</span><strong>{{ formatNumber(page.views) }}</strong></div>
              <span class="analytics-ranking__track" aria-hidden="true">
                <span :style="{ width: `${100 * page.views / data.pages[0].views}%` }"></span>
              </span>
            </li>
          </ol>
        </section>
      </div>
    </template>
  </section>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { computed, ref, watch } from 'vue'
import { AdminApiError, getSiteAnalytics } from '../../admin/api.mjs'

const props = defineProps({ active: Boolean })
const emit = defineEmits(['expired'])
const days = ref(7)
const data = ref(null)
const loading = ref(false)
const error = ref('')
const refresh = ref(0)
const metric = ref('views')
const numberFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const formatNumber = value => numberFormat.format(value)
const formatDay = date => date.slice(5).replace('-', '/')
const pageLabels = {
  intro: '首页', 'content-one': '内容分类', blog: '博客首页', 'blog-content': '文章归档',
  'blog-post': '博客文章', works: '作品', me: '关于'
}

const ticks = computed(() => {
  const peak = Math.max(...data.value.daily.map(day => day[metric.value]), 4)
  const step = Math.ceil(peak / 4)
  return [4 * step, 3 * step, 2 * step, step, 0]
})
const chartDates = computed(() => {
  const daily = data.value.daily
  return [daily[0], daily[Math.round((daily.length - 1) / 2)], daily[daily.length - 1]]
})

watch([() => props.active, days, refresh], async ([active, range], _, onCleanup) => {
  if (!active) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  error.value = ''
  loading.value = true
  try {
    const dashboard = await getSiteAnalytics(range, controller.signal)
    if (!controller.signal.aborted) data.value = dashboard
  } catch (failure) {
    if (!controller.signal.aborted) {
      if (failure.status === 401) emit('expired')
      else error.value = failure instanceof AdminApiError ? failure.message : '访问数据加载失败'
    }
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}, { immediate: true })
</script>

<style scoped>
.analytics-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin: 0 0 20px; }
.analytics-metric { padding: 19px 22px 22px; }
.analytics-metric--primary { background: #f8eaf0; border-color: #ead8e0; }
.analytics-metric dt { margin-bottom: 7px; color: var(--admin-muted); font-weight: 580; }
.analytics-metric dd { margin: 0; font-size: clamp(25px, 4vw, 43px); font-weight: 670; line-height: 1.08; letter-spacing: -0.045em; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.analytics-metric--primary dd { color: var(--admin-accent-dark); }
.analytics-panels { display: grid; grid-template-columns: minmax(0, 2.25fr) minmax(220px, 1fr); align-items: start; gap: 20px; }
.analytics-panel { padding: 21px 22px 19px; }
.analytics-panel__heading { display: flex; justify-content: space-between; flex-wrap: wrap; align-items: center; gap: 10px; min-height: 36px; }
.analytics-toggle { display: flex; gap: 3px; padding: 3px; border-radius: 8px; background: var(--admin-bg); }
.analytics-toggle button { padding: 5px 8px; border: 0; border-radius: 5px; background: transparent; color: var(--admin-muted); font-size: 13px; }
.analytics-toggle button[aria-pressed="true"] { background: var(--admin-accent-soft); color: var(--admin-accent-dark); font-weight: 650; }
.analytics-chart { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: 192px auto; column-gap: 10px; row-gap: 7px; margin: 23px 0 18px; }
.analytics-chart__scale { display: flex; flex-direction: column; justify-content: space-between; margin-block: -0.5em; color: var(--admin-muted); text-align: end; font-size: 11px; font-variant-numeric: tabular-nums; }
.analytics-chart__scale span { line-height: 1; }
.analytics-chart__plot { display: grid; }
.analytics-chart__grid, .analytics-chart__bars { grid-area: 1 / 1; display: flex; }
.analytics-chart__grid { flex-direction: column; justify-content: space-between; }
.analytics-chart__grid span { border-top: 1px solid var(--admin-line); }
.analytics-chart__bars { align-items: end; justify-content: space-around; gap: 3px; padding: 0 7px 1px; }
.analytics-chart__bars--dense { gap: 1px; padding-inline: 0; }
.analytics-chart__bar { flex: 1; min-width: 0; max-width: 42px; height: var(--height); border-radius: 4px 4px 0 0; background: #a34060; }
.analytics-chart__bar:hover { background: var(--admin-accent-dark); }
.analytics-chart__dates { grid-column: 2; display: flex; justify-content: space-between; font-size: 11px; color: var(--admin-muted); font-variant-numeric: tabular-nums; }
.analytics-details { border-top: 1px solid var(--admin-line); padding-top: 11px; color: var(--admin-muted); font-size: 13px; }
.analytics-details summary { width: fit-content; cursor: pointer; }
.analytics-details__body { max-height: 220px; overflow: auto; margin-top: 8px; }
.analytics-details table { width: 100%; border-collapse: collapse; text-align: start; }
.analytics-details th, .analytics-details td { padding: 6px 7px; border-bottom: 1px solid var(--admin-line); text-align: end; }
.analytics-details th:first-child { text-align: start; }
.analytics-details tbody th { font-weight: 400; }
.analytics-ranking { display: grid; gap: 17px; margin: 14px 0 2px; padding: 0; list-style: none; }
.analytics-ranking li > div { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
.analytics-ranking strong { font-variant-numeric: tabular-nums; }
.analytics-ranking__track, .analytics-ranking__track > span { display: block; height: 6px; border-radius: 9px; }
.analytics-ranking__track { background: #f3edf0; }
.analytics-ranking__track > span { background: #ad5573; }

@media (max-width: 1040px) { .analytics-panels { grid-template-columns: 1fr; } }
@media (max-width: 570px) {
  .analytics-metrics { gap: 7px; margin-bottom: 12px; }
  .analytics-metric { padding: 12px 8px 13px; }
  .analytics-metric dt { font-size: 12px; }
  .analytics-panels { gap: 12px; }
  .analytics-panel { padding: 15px; }
  .analytics-chart { grid-template-rows: 144px auto; }
}
</style>
