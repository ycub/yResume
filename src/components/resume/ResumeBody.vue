<script setup lang="ts">
import { computed } from 'vue'
import { sectionColumn, visibleSections, type ResumeData } from '../../lib/resume-model'
import { resolveDocStyle, resolveTheme } from '../../lib/resume-theme'
import ResumeHeader from './parts/ResumeHeader.vue'
import SummaryBlock from './parts/SummaryBlock.vue'
import SectionBlock from './parts/SectionBlock.vue'

const props = defineProps<{ data: ResumeData }>()
const resolved = computed(() => resolveTheme(props.data.theme))
const sections = computed(() => visibleSections(props.data))
const isColumns = computed(() => resolved.value.layout === 'columns')
const leftSections = computed(() => sections.value.filter((s) => sectionColumn(s) === 'left'))
const rightSections = computed(() => sections.value.filter((s) => sectionColumn(s) === 'right'))
const headerClass = computed(() => {
  const { headerStyle, headerPhoto, headerInfoLayout } = resolved.value
  const align =
    headerStyle === 'left'
      ? 'tpl-left-header'
      : headerStyle === 'right'
        ? 'tpl-right-header'
        : 'tpl-classic'
  return [align, `photo-${headerPhoto}`, `info-${headerInfoLayout}`]
})
</script>

<template>
  <div
    class="resume-doc"
    :class="[headerClass, `layout-${resolved.layout}`, `heading-${resolved.sectionHeadingStyle}`]"
    :style="resolveDocStyle(data.theme)"
  >
    <template v-if="isColumns">
      <div class="r-col r-col-left">
        <ResumeHeader :data="data" />
        <SectionBlock v-for="sec in leftSections" :key="sec.id" :section="sec" />
      </div>
      <div class="r-col r-col-right">
        <slot name="contrib" />
        <SummaryBlock :data="data" />
        <SectionBlock v-for="sec in rightSections" :key="sec.id" :section="sec" />
      </div>
    </template>
    <template v-else>
      <ResumeHeader :data="data" />
      <slot name="contrib" />
      <SummaryBlock :data="data" />
      <div class="r-content">
        <SectionBlock v-for="sec in sections" :key="sec.id" :section="sec" />
      </div>
    </template>
  </div>
</template>

<style src="./resume-document.css"></style>
