<template>
  <section v-loading="isLoading" class="dashboard">
    <div class="dashboard__toolbar">
      <h2 class="dashboard__heading">访问仪表盘</h2>
      <div class="dashboard__controls">
        <el-select v-model="days" class="dashboard__range" aria-label="统计时间范围" @change="loadDashboard">
          <el-option
            v-for="option in ANALYTICS_PERIOD_OPTIONS"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
        <el-button :loading="isLoading" @click="loadDashboard">刷新</el-button>
      </div>
    </div>

    <template v-if="dashboard">
      <el-row :gutter="16" class="dashboard__metrics">
        <el-col :xs="24" :sm="8">
          <el-card shadow="never" class="dashboard__metric dashboard__metric--primary">
            <el-statistic title="浏览量（PV）" :value="totalViews" />
          </el-card>
        </el-col>
        <el-col :xs="24" :sm="8">
          <el-card shadow="never" class="dashboard__metric">
            <el-statistic title="独立访客（UV）" :value="totalVisitors" />
          </el-card>
        </el-col>
        <el-col :xs="24" :sm="8">
          <el-card shadow="never" class="dashboard__metric">
            <el-statistic title="日均浏览量" :value="averageViews" :precision="1" />
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="16" class="dashboard__panels">
        <el-col :xs="24" :lg="16">
          <el-card shadow="never" class="dashboard__panel">
            <template #header>
              <div class="dashboard__panel-header">
                <span>访问趋势</span>
                <el-radio-group v-model="metric" size="small">
                  <el-radio-button value="views">浏览量</el-radio-button>
                  <el-radio-button value="visitors">独立访客</el-radio-button>
                </el-radio-group>
              </div>
            </template>

            <div class="trend-chart" aria-hidden="true">
              <div class="trend-chart__scale">
                <span v-for="tick in ticks" :key="tick">{{ formatNumber(tick) }}</span>
              </div>
              <div class="trend-chart__plot">
                <div class="trend-chart__grid">
                  <span v-for="tick in ticks" :key="tick"></span>
                </div>
                <div class="trend-chart__bars" :class="{ 'trend-chart__bars--dense': days > 30 }">
                  <el-tooltip
                    v-for="day in dailyRows"
                    :key="day.date"
                    :content="`${day.date} · ${formatNumber(day[metric])}`"
                    placement="top"
                  >
                    <span
                      class="trend-chart__bar"
                      :style="{ height: `${(100 * day[metric]) / ticks[0]}%` }"
                    ></span>
                  </el-tooltip>
                </div>
              </div>
              <div class="trend-chart__dates">
                <span v-for="day in chartDateTicks" :key="day.date">{{ formatShortDay(day.date) }}</span>
              </div>
            </div>

            <el-collapse class="dashboard__daily-collapse">
              <el-collapse-item title="查看每日明细数据" name="daily">
                <el-table :data="dailyRows" size="small" max-height="260" stripe>
                  <el-table-column prop="date" label="日期" />
                  <el-table-column label="浏览量" align="right">
                    <template #default="{ row }">{{ formatNumber(row.views) }}</template>
                  </el-table-column>
                  <el-table-column label="独立访客" align="right">
                    <template #default="{ row }">{{ formatNumber(row.visitors) }}</template>
                  </el-table-column>
                </el-table>
              </el-collapse-item>
            </el-collapse>
          </el-card>
        </el-col>

        <el-col :xs="24" :lg="8">
          <el-card shadow="never" class="dashboard__panel">
            <template #header>
              <span>页面排行</span>
            </template>
            <el-empty v-if="!pageRows.length" description="这段时间暂无访问记录" :image-size="64" />
            <ul v-else class="page-ranking">
              <li v-for="item in pageRows" :key="item.page" class="page-ranking__item">
                <div class="page-ranking__label">
                  <span>{{ ANALYTICS_PAGE_LABEL[item.page] || item.page }}</span>
                  <strong>{{ formatNumber(item.views) }}</strong>
                </div>
                <el-progress :percentage="item.percentage" :show-text="false" :stroke-width="6" />
              </li>
            </ul>
          </el-card>
        </el-col>
      </el-row>
    </template>

    <el-empty v-else-if="!isLoading" description="暂无统计数据" />
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getDashboard } from '@/api/analytics'
import { ANALYTICS_PAGE_LABEL, ANALYTICS_PERIOD_OPTIONS, DEFAULT_ANALYTICS_DAYS } from '@/constants/analytics'
import { formatShortDay } from '@/utils/date'

const days = ref(DEFAULT_ANALYTICS_DAYS)
const metric = ref('views')
const isLoading = ref(false)
const dashboard = ref(null)
let controller = null

const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const formatNumber = (value) => numberFormatter.format(Number(value) || 0)

// 后端 Long 字段统一序列化为字符串，计算前安全转为 Number
const totalViews = computed(() => Number(dashboard.value?.views ?? 0))
const totalVisitors = computed(() => Number(dashboard.value?.visitors ?? 0))

const dailyRows = computed(() =>
  (dashboard.value?.daily ?? []).map((item) => ({
    date: item.date,
    views: Number(item.views ?? 0),
    visitors: Number(item.visitors ?? 0)
  }))
)

const averageViews = computed(() => {
  if (!dailyRows.value.length) {
    return 0
  }
  return totalViews.value / dailyRows.value.length
})

const ticks = computed(() => {
  const peak = Math.max(...dailyRows.value.map((day) => day[metric.value]), 4)
  const step = Math.ceil(peak / 4)
  return [4 * step, 3 * step, 2 * step, step, 0]
})

const chartDateTicks = computed(() => {
  const rows = dailyRows.value
  if (!rows.length) {
    return []
  }
  if (rows.length <= 2) {
    return rows
  }
  return [rows[0], rows[Math.round((rows.length - 1) / 2)], rows[rows.length - 1]]
})

const pageRows = computed(() => {
  const pages = (dashboard.value?.pages ?? []).map((item) => ({
    page: item.page,
    views: Number(item.views ?? 0),
    visitors: Number(item.visitors ?? 0)
  }))
  const topViews = Math.max(...pages.map((item) => item.views), 1)
  return pages.map((item) => ({
    ...item,
    percentage: Math.min(100, Math.round((100 * item.views) / topViews))
  }))
})

async function loadDashboard() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  isLoading.value = true
  try {
    const data = await getDashboard(days.value, { signal: current.signal })
    if (!current.signal.aborted) {
      dashboard.value = data
    }
  } catch {
    // 取消请求静默忽略；业务与网络错误提示由 utils/request.js 统一处理
  } finally {
    if (controller === current) {
      isLoading.value = false
      controller = null
    }
  }
}

onMounted(loadDashboard)
onBeforeUnmount(() => controller?.abort())
</script>

<style lang="scss" scoped>
.dashboard__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.dashboard__heading {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.dashboard__controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.dashboard__range {
  width: 136px;
}

.dashboard__metrics {
  margin-bottom: 16px;
}

.dashboard__metric {
  border-radius: 10px;
  margin-bottom: 12px;
}

.dashboard__metric--primary {
  background: var(--hong-brand-soft);
  border-color: #ead8e0;
}

.dashboard__panel {
  border-radius: 10px;
  margin-bottom: 16px;
}

.dashboard__panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.trend-chart {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: 196px auto;
  column-gap: 10px;
  row-gap: 8px;
  margin: 8px 0 18px;
}

.trend-chart__scale {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: var(--hong-ink-muted);
  text-align: right;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.trend-chart__plot {
  display: grid;
}

.trend-chart__grid,
.trend-chart__bars {
  grid-area: 1 / 1;
  display: flex;
}

.trend-chart__grid {
  flex-direction: column;
  justify-content: space-between;

  span {
    border-top: 1px solid var(--hong-admin-line);
  }
}

.trend-chart__bars {
  align-items: flex-end;
  justify-content: space-around;
  gap: 4px;
  padding: 0 6px 1px;
}

.trend-chart__bars--dense {
  gap: 1px;
  padding-inline: 0;
}

.trend-chart__bar {
  flex: 1;
  min-width: 0;
  max-width: 40px;
  border-radius: 4px 4px 0 0;
  background: #a34060;
  transition: background-color 160ms ease;

  &:hover {
    background: var(--hong-brand-dark);
  }
}

.trend-chart__dates {
  grid-column: 2;
  display: flex;
  justify-content: space-between;
  color: var(--hong-ink-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.dashboard__daily-collapse {
  border-top: 0;
}

.page-ranking {
  display: grid;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.page-ranking__label {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
  font-size: 14px;
}
</style>
