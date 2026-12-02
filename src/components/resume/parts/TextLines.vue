<script setup lang="ts">
import { computed } from 'vue'
import { parseMarkdownLine, type MarkdownListItem } from '../../../lib/resume-model'
import ListItems from './ListItems.vue'
import RichText from './RichText.vue'

/** 文本块 / 条目块 / 项目块共用的 Markdown 正文：- 开头成列表，缩进形成嵌套列表，普通行不带圆点 */
const props = defineProps<{ lines: string[]; editPath?: string }>()

type TextRun =
  | { list: true; i: number; ordered: boolean; start: number; items: MarkdownListItem[] }
  | { list: false; i: number; text: string }

function appendItem(items: MarkdownListItem[], item: MarkdownListItem) {
  const path: MarkdownListItem[] = []
  let siblings = items
  while (siblings.length) {
    const last = siblings[siblings.length - 1]
    path.push(last)
    siblings = last.children
  }
  while (path.length && path[path.length - 1].indent >= item.indent) path.pop()
  if (path.length) path[path.length - 1].children.push(item)
  else items.push(item)
}

const runs = computed<TextRun[]>(() => {
  const out: TextRun[] = []
  props.lines.forEach((line, i) => {
    if (!line.trim()) return
    const parsed = parseMarkdownLine(line)
    if (parsed.list) {
      const item: MarkdownListItem = {
        i,
        text: parsed.text,
        indent: parsed.indent,
        ordered: parsed.ordered,
        start: parsed.start,
        children: [],
      }
      const last = out[out.length - 1]
      if (last?.list && last.ordered === parsed.ordered) appendItem(last.items, item)
      else out.push({ list: true, i, ordered: parsed.ordered, start: parsed.start, items: [item] })
    } else {
      out.push({ list: false, i, text: parsed.text })
    }
  })
  return out
})
</script>

<template>
  <div :data-edit="editPath">
    <template v-for="run in runs" :key="run.i">
      <ListItems v-if="run.list" :items="run.items" :ordered="run.ordered" :start="run.start" />
      <p v-else class="r-text-line"><RichText :text="run.text" /></p>
    </template>
  </div>
</template>
