<script setup lang="ts">
import type { Component } from 'vue'
import { nextTick, ref, watch } from 'vue'

interface GridIcon {
  key: string
  name: string
  icon: Component | null
}

/** 图标选择器的单选网格：7 列，方向键移动，向上越界时交还给上层 */
const props = defineProps<{
  items: GridIcon[]
  value?: string
  label: string
}>()

const emit = defineEmits<{
  (e: 'select', key: string): void
  (e: 'leave-up'): void
}>()

const COLS = 7
const active = ref(0)
const gridEl = ref<HTMLElement | null>(null)

watch(
  () => props.items,
  () => {
    active.value = 0
  },
)

function focusAt(index: number) {
  const list = props.items
  if (!list.length) return
  active.value = Math.max(0, Math.min(list.length - 1, index))
  nextTick(() => {
    gridEl.value?.querySelectorAll<HTMLElement>('[role="radio"]')[active.value]?.focus()
  })
}

defineExpose({
  focusFirst: () => focusAt(0),
  focusLast: () => focusAt(props.items.length - 1),
})

function onKeydown(e: KeyboardEvent) {
  const list = props.items
  const i = active.value
  const col = i % COLS
  let next: number
  switch (e.key) {
    case 'ArrowRight':
      if (col === COLS - 1 || i === list.length - 1) return
      next = i + 1
      break
    case 'ArrowLeft':
      if (col === 0) return
      next = i - 1
      break
    case 'ArrowDown':
      if (i + COLS >= list.length) return
      next = i + COLS
      break
    case 'ArrowUp':
      if (i < COLS) {
        e.preventDefault()
        emit('leave-up')
        return
      }
      next = i - COLS
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = list.length - 1
      break
    default:
      return
  }
  e.preventDefault()
  focusAt(next)
}
</script>

<template>
  <div
    ref="gridEl"
    role="radiogroup"
    :aria-label="label"
    class="grid grid-cols-7 gap-1"
    @keydown="onKeydown"
  >
    <button
      v-for="(o, i) in items"
      :key="o.key"
      type="button"
      role="radio"
      :aria-checked="value === o.key"
      :aria-label="o.name"
      :title="o.name"
      :tabindex="i === active ? 0 : -1"
      class="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
      :class="
        value === o.key
          ? 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground'
          : ''
      "
      @focus="active = i"
      @click="emit('select', o.key)"
    >
      <component :is="o.icon" class="size-4" />
    </button>
  </div>
</template>
