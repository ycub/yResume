<script setup lang="ts">
import { computed } from 'vue'
import { buildChart, type ContribDay } from '../../../lib/contrib-chart'
import { t } from '~/lib/i18n'

const props = defineProps<{ user: string; days?: ContribDay[]; total?: number }>()
const chart = computed(() => buildChart(props.days || []))
const cell = 11
const gap = 3
const width = computed(() => Math.max(1, chart.value.weeks.length) * (cell + gap))
const colors = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39']
</script>

<template>
  <section class="r-contrib" :aria-label="t('GitHub 贡献')">
    <div class="r-contrib-scroll">
      <svg :viewBox="`0 0 ${width} 98`" role="img" :aria-label="t('{user} 近一年贡献', { user })">
        <g v-for="w in chart.weeks" :key="w.x">
          <rect
            v-for="c in w.col"
            :key="c.date"
            :x="w.x * (cell + gap)"
            :y="c.y * (cell + gap)"
            :width="cell"
            :height="cell"
            rx="2"
            :fill="colors[c.level]"
          />
        </g>
      </svg>
    </div>
    <div class="r-contrib-foot">
      <a :href="`https://github.com/${user}`" target="_blank" rel="noopener noreferrer">
        {{ t('近一年 {n} 次贡献', { n: total ?? 0 }) }}
      </a>
      <span class="r-contrib-legend"
        ><span>Less</span>
        <i v-for="(col, i) in colors" :key="i" :style="{ background: col }" />
        <span>More</span></span
      >
    </div>
  </section>
</template>
