<script setup lang="ts">
import type { EntryLikeBlock } from '../../../lib/resume-model'
import EntryHeader from './EntryHeader.vue'
import TextLines from './TextLines.vue'

const props = defineProps<{
  entry: EntryLikeBlock
  blockId?: string
  sectionId?: string
  empty?: boolean
}>()
const base = () => `sections.${props.sectionId}.blocks.${props.blockId}`
</script>

<template>
  <article
    class="r-entry r-block"
    :class="{ 'r-empty-block': props.empty }"
    :data-block-id="props.blockId"
  >
    <EntryHeader
      :title="props.entry.unit"
      :meta-center="props.entry.metaCenter"
      :meta-right="props.entry.metaRight"
      :meta-below="props.entry.metaBelow"
      :title-path="`${base()}.unit`"
      :meta-center-path="`${base()}.metaCenter`"
      :meta-right-path="`${base()}.metaRight`"
      :meta-below-path="`${base()}.metaBelow`"
    />
    <TextLines
      class="r-prose r-entry-body"
      :lines="props.entry.lines"
      :edit-path="`${base()}.lines`"
    />
  </article>
</template>
