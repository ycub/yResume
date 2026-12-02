<script setup lang="ts">
import { computed } from 'vue'
import type { EntryMetaPosition } from '../../../lib/resume-theme'

const props = defineProps<{
  title: string
  metaCenter?: string
  metaRight?: string
  metaBelow?: string
  titlePath?: string
  metaCenterPath?: string
  metaRightPath?: string
  metaBelowPath?: string
}>()

interface MetaGroup {
  slot: EntryMetaPosition
  value: string
  path?: string
  filled: boolean
}

const SLOTS: EntryMetaPosition[] = ['center', 'right', 'below']

const groups = computed<MetaGroup[]>(() => {
  const values: Record<EntryMetaPosition, string> = {
    center: props.metaCenter ?? '',
    right: props.metaRight ?? '',
    below: props.metaBelow ?? '',
  }
  const paths: Record<EntryMetaPosition, string | undefined> = {
    center: props.metaCenterPath,
    right: props.metaRightPath,
    below: props.metaBelowPath,
  }
  return SLOTS.map((slot) => ({
    slot,
    value: values[slot],
    path: paths[slot],
    filled: !!values[slot],
  }))
})

// 只有真有内容时才撑出对应网格列 / 行，否则标题不必让出宽度、下方也不多出一行间距
const filled = (slot: EntryMetaPosition) => !!groups.value.find((g) => g.slot === slot)?.filled
</script>

<template>
  <header
    class="r-entry-header"
    :class="{ 'r-has-center': filled('center'), 'r-has-below': filled('below') }"
  >
    <h3 class="r-entry-title" :data-edit="titlePath">{{ title }}</h3>
    <div
      v-for="group in groups"
      :key="group.slot"
      class="r-entry-meta"
      :class="[`r-meta-${group.slot}`, { 'r-empty-value': !group.filled }]"
    >
      <p
        class="r-entry-meta-value"
        :class="{ 'r-empty-value': !group.value }"
        :data-edit="group.path"
      >
        {{ group.value }}
      </p>
    </div>
  </header>
</template>
