<script setup lang="ts">
import { computed } from 'vue'
import { blockHasContent, type ResumeSection } from '../../../lib/resume-model'
import SectionHeading from './SectionHeading.vue'
import EntryBlock from './EntryBlock.vue'
import TextLines from './TextLines.vue'

// 空区块保留标题占位；空块编辑已移到右栏，预览与导出一致隐藏。
const props = defineProps<{ section: ResumeSection }>()

const blocks = computed(() => props.section.blocks)
const hasContent = computed(() => props.section.blocks.some(blockHasContent))
</script>

<template>
  <section
    class="r-section"
    :class="[`section-${section.id}`, { 'r-section-empty': !hasContent }]"
    :data-section-id="section.id"
    :aria-labelledby="`heading-${section.id}`"
  >
    <SectionHeading :id="section.id" :title="section.title" />

    <template v-for="b in blocks" :key="b.id">
      <TextLines
        v-if="b.kind === 'text'"
        class="r-prose r-block"
        :class="{ 'r-empty-block': !blockHasContent(b) }"
        :data-block-id="b.id"
        :lines="b.lines"
        :edit-path="`sections.${section.id}.blocks.${b.id}.lines`"
      />
      <EntryBlock
        v-else
        :entry="b"
        :empty="!blockHasContent(b)"
        :block-id="b.id"
        :section-id="section.id"
      />
    </template>
  </section>
</template>
