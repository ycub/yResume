<script setup lang="ts">
import { computed } from 'vue'
import { normalizeInfoHref } from '../../../lib/resume-model'

const props = defineProps<{ text: string }>()

type Segment = { text: string; bold: boolean; href?: string; title?: string }
type Link = { href: string; title?: string }

const TOKEN = /\*\*|\[([^\]]+)\]\(([^\s)]+)(?:\s+(["'])([^"']*)\3)?\)/g

function boldPairIndexes(text: string) {
  const positions = [...text.matchAll(/\*\*/g)].map((m) => m.index ?? 0)
  const paired = new Set<number>()
  for (let i = 0; i + 1 < positions.length; i += 2) {
    paired.add(positions[i])
    paired.add(positions[i + 1])
  }
  return paired
}

function pushLabel(out: Segment[], label: string, bold: boolean, link: Link) {
  const paired = boldPairIndexes(label)
  let localBold = bold
  let last = 0
  for (const at of paired) {
    if (at > last) out.push({ text: label.slice(last, at), bold: localBold, ...link })
    localBold = !localBold
    last = at + 2
  }
  if (last < label.length) out.push({ text: label.slice(last), bold: localBold, ...link })
}

const segments = computed<Segment[]>(() => {
  const source = String(props.text || '')
  const out: Segment[] = []
  const paired = boldPairIndexes(source)
  let bold = false
  let last = 0
  for (const m of source.matchAll(TOKEN)) {
    const at = m.index ?? 0
    if (at > last) out.push({ text: source.slice(last, at), bold })
    if (m[1] !== undefined) {
      const href = normalizeInfoHref(m[2])
      if (href) pushLabel(out, m[1], bold, { href, title: m[4] })
      else out.push({ text: m[0], bold })
    } else if (paired.has(at)) {
      bold = !bold
    } else {
      out.push({ text: '**', bold })
    }
    last = at + m[0].length
  }
  if (last < source.length) out.push({ text: source.slice(last), bold })
  return out
})
</script>

<template>
  <span>
    <template v-for="(seg, i) in segments" :key="i">
      <a
        v-if="seg.href"
        class="r-inline-link"
        :href="seg.href"
        :title="seg.title || undefined"
        target="_blank"
        rel="noopener noreferrer"
      >
        <strong v-if="seg.bold">{{ seg.text }}</strong>
        <template v-else>{{ seg.text }}</template>
      </a>
      <strong v-else-if="seg.bold">{{ seg.text }}</strong>
      <template v-else>{{ seg.text }}</template>
    </template>
  </span>
</template>
