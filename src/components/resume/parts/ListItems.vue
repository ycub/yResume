<script setup lang="ts">
import type { MarkdownListItem } from '../../../lib/resume-model'
import RichText from './RichText.vue'

defineProps<{ items: MarkdownListItem[]; ordered: boolean; start: number }>()

type Group = { key: number; ordered: boolean; start: number; items: MarkdownListItem[] }

function groups(items: MarkdownListItem[]): Group[] {
  const out: Group[] = []
  for (const item of items) {
    const last = out[out.length - 1]
    if (last && last.ordered === item.ordered) last.items.push(item)
    else out.push({ key: item.i, ordered: item.ordered, start: item.start, items: [item] })
  }
  return out
}
</script>

<template>
  <component :is="ordered ? 'ol' : 'ul'" v-bind="ordered ? { start } : {}">
    <li v-for="item in items" :key="item.i">
      <RichText :text="item.text" />
      <ListItems
        v-for="group in groups(item.children)"
        :key="group.key"
        :items="group.items"
        :ordered="group.ordered"
        :start="group.start"
      />
    </li>
  </component>
</template>
