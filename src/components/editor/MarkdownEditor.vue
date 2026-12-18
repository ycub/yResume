<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { Bold, Link2, List } from '@lucide/vue'
import { Textarea } from '@/components/ui/textarea'
import { Toolbar, ToolbarButton } from '@/components/ui/toolbar'
import { t } from '~/lib/i18n'

const model = defineModel<string>()
const emit = defineEmits<{ blur: [event: FocusEvent] }>()

const props = defineProps<{
  placeholder?: string
  class?: string
}>()

const wrap = useTemplateRef<HTMLDivElement>('wrap')
const undoStack: string[] = []
let applying = false
let observer: ResizeObserver | null = null
let frame = 0

function input(): HTMLTextAreaElement | null {
  return wrap.value?.querySelector('textarea') ?? null
}

function resize() {
  const el = input()
  if (!el || el.offsetParent === null || !el.clientWidth) return
  el.style.height = 'auto'
  el.style.height = `${Math.max(88, el.scrollHeight)}px`
  el.style.overflowY = el.scrollHeight > 600 ? 'auto' : 'hidden'
}

function scheduleResize() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(resize)
}

function onInput(value: string) {
  if (applying) return
  undoStack.length = 0
  model.value = value
  resize()
}

function onFocusout(event: FocusEvent) {
  emit('blur', event)
}

function apply(next: string, start: number, end = start) {
  if (next === model.value) return
  undoStack.push(model.value ?? '')
  if (undoStack.length > 50) undoStack.shift()
  applying = true
  model.value = next
  void nextTick(() => {
    applying = false
    const el = input()
    if (el) {
      el.focus()
      el.setSelectionRange(start, end)
    }
    resize()
  })
}

function undoFormat() {
  const previous = undoStack.pop()
  if (previous === undefined) return false
  applying = true
  model.value = previous
  void nextTick(() => {
    applying = false
    resize()
  })
  return true
}

function toggleBold() {
  const el = input()
  if (!el) return
  const value = el.value
  const from = el.selectionStart
  const to = el.selectionEnd
  const token = '**'

  if (from === to) return

  if (
    value.slice(from - token.length, from) === token &&
    value.slice(to, to + token.length) === token
  ) {
    const next = `${value.slice(0, from - token.length)}${value.slice(from, to)}${value.slice(to + token.length)}`
    apply(next, from - token.length, to - token.length)
    return
  }

  const selected = value.slice(from, to)
  if (
    selected.startsWith(token) &&
    selected.endsWith(token) &&
    selected.length > token.length * 2
  ) {
    const inner = selected.slice(token.length, -token.length)
    const next = `${value.slice(0, from)}${inner}${value.slice(to)}`
    apply(next, from, from + inner.length)
    return
  }

  const next = `${value.slice(0, from)}${token}${selected}${token}${value.slice(to)}`
  apply(next, from + token.length, to + token.length)
}

function insertLink() {
  const el = input()
  if (!el) return
  const value = el.value
  const from = el.selectionStart
  const to = el.selectionEnd
  const label = value.slice(from, to) || t('链接文字')
  const inserted = `[${label}](https://)`
  const urlStart = from + label.length + 3
  apply(`${value.slice(0, from)}${inserted}${value.slice(to)}`, urlStart, urlStart + 8)
}

function toggleList() {
  const el = input()
  if (!el) return
  const value = el.value
  const lineStart = value.lastIndexOf('\n', el.selectionStart - 1) + 1
  const lineEnd = value.indexOf('\n', el.selectionStart)
  const end = lineEnd === -1 ? value.length : lineEnd
  const line = value.slice(lineStart, end)
  const nextLine = line.startsWith('- ') ? line.slice(2) : `- ${line}`
  const next = `${value.slice(0, lineStart)}${nextLine}${value.slice(end)}`
  const offset = line.startsWith('- ') ? -2 : 2
  apply(
    next,
    Math.max(lineStart, el.selectionStart + offset),
    Math.max(lineStart, el.selectionEnd + offset),
  )
}

function onKeydown(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLTextAreaElement)) return
  const el = event.target

  if (
    event.key === ' ' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.isComposing &&
    el.selectionStart === el.selectionEnd
  ) {
    const at = el.selectionStart
    const value = el.value
    if (at > 0 && value[at - 1] === '-' && (at === 1 || value[at - 2] === '\n')) {
      event.preventDefault()
      apply(`${value.slice(0, at)} ${value.slice(at)}`, at + 1)
      return
    }
  }

  if (!event.ctrlKey && !event.metaKey) return
  const key = event.key.toLowerCase()
  if (key === 'z' && !event.shiftKey) {
    if (undoStack.length) {
      event.preventDefault()
      event.stopPropagation()
      undoFormat()
    }
    return
  }
  if (key === 'b' || key === 'k') {
    event.preventDefault()
    event.stopPropagation()
    if (key === 'b') toggleBold()
    else insertLink()
  }
}

onMounted(() => {
  scheduleResize()
  window.addEventListener('resize', scheduleResize)
  if (wrap.value) {
    observer = new ResizeObserver(scheduleResize)
    observer.observe(wrap.value)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', scheduleResize)
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
watch(
  () => model.value,
  () => void nextTick(scheduleResize),
)
</script>

<template>
  <div ref="wrap" class="min-w-0 space-y-1" @keydown="onKeydown">
    <Toolbar :aria-label="t('格式')" class="gap-1">
      <ToolbarButton
        :title="t('加粗 (Ctrl+B)')"
        :aria-label="t('加粗')"
        class="pointer-coarse:size-11"
        @mousedown.prevent
        @click="toggleBold"
      >
        <Bold class="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        :title="t('插入链接 (Ctrl+K)')"
        :aria-label="t('插入链接')"
        class="pointer-coarse:size-11"
        @mousedown.prevent
        @click="insertLink"
      >
        <Link2 class="size-3.5" />
      </ToolbarButton>
      <ToolbarButton
        :title="t('列表项')"
        :aria-label="t('列表项')"
        class="pointer-coarse:size-11"
        @mousedown.prevent
        @click="toggleList"
      >
        <List class="size-3.5" />
      </ToolbarButton>
    </Toolbar>
    <Textarea
      :model-value="model"
      :placeholder="placeholder"
      :class="props.class"
      @update:model-value="onInput"
      @focusout="onFocusout"
    />
  </div>
</template>
