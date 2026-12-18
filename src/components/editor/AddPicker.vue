<script setup lang="ts">
import { Plus, Search } from '@lucide/vue'
import type { Component } from 'vue'
import { computed, nextTick, ref, watch } from 'vue'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { t } from '~/lib/i18n'

/**
 * 「添加 X」选择面板：顶部搜索、中间可滚动的预制项、底部固定的自定义项。
 * 添加区块 / 添加信息 / 添加块共用，保证入口、搜索与键盘行为一致。
 */
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    label: string
    items: { key: string; label: string; icon?: Component | null }[]
    /** 钉在滚动区底部的自定义项文案；不传则不显示 */
    fallback?: string
    searchPlaceholder?: string
    /** 只有两项时不需要搜索 */
    searchable?: boolean
  }>(),
  { searchable: true },
)

const emit = defineEmits<{
  (e: 'select', key: string): void
  (e: 'fallback'): void
}>()

const open = ref(false)
const query = ref('')
const active = ref(0)
const contentEl = ref<HTMLElement | null>(null)
const listEl = ref<HTMLElement | null>(null)

const placeholder = computed(() => {
  if (props.searchPlaceholder) return props.searchPlaceholder
  // 去掉「添加」/「Add」前缀，剩下的名词就是搜索对象
  const keyword = props.label.replace(/^添加/, '').replace(/^Add\s+/i, '')
  // 中文标签拼成整句查表（如「搜索区块」），英文标签套用占位符模板
  return /[\u4e00-\u9fff]/.test(keyword)
    ? t(`搜索${keyword}`)
    : t('搜索{label}', { label: keyword })
})
const initialFocus = computed(() =>
  props.searchable ? '[data-search]' : '[data-slot="add-option"]',
)

const filtered = computed(() => {
  const needle = query.value.trim()
  if (!needle) return props.items
  return props.items.filter((item) => item.label.includes(needle) || item.key.includes(needle))
})

watch(open, (opened) => {
  if (!opened) return
  query.value = ''
  active.value = 0
})

watch(query, () => {
  active.value = 0
})

function choose(key: string) {
  emit('select', key)
  open.value = false
}

function runFallback() {
  emit('fallback')
  open.value = false
}

function focusOption(index: number) {
  const items = filtered.value
  if (!items.length) return
  active.value = Math.max(0, Math.min(items.length - 1, index))
  nextTick(() => {
    listEl.value?.querySelectorAll<HTMLElement>('[data-slot="add-option"]')[active.value]?.focus()
  })
}

function focusSearch() {
  contentEl.value?.querySelector<HTMLElement>('[data-search]')?.focus()
}

function onSearchKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    focusOption(0)
    return
  }
  if (e.key === 'Enter' && !e.isComposing) {
    const first = filtered.value[0]
    if (!first) return
    e.preventDefault()
    choose(first.key)
  }
}

function onListKeydown(e: KeyboardEvent) {
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      focusOption(active.value + 1)
      break
    case 'ArrowUp':
      e.preventDefault()
      if (active.value === 0) focusSearch()
      else focusOption(active.value - 1)
      break
    case 'Home':
      e.preventDefault()
      focusOption(0)
      break
    case 'End':
      e.preventDefault()
      focusOption(filtered.value.length - 1)
      break
  }
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger
      v-bind="$attrs"
      variant="outline"
      size="sm"
      class="w-full border-dashed"
      :aria-label="label"
      ><Plus />{{ label }}</PopoverTrigger
    >

    <PopoverContent
      side="bottom"
      align="start"
      :side-offset="4"
      :initial-focus="initialFocus"
      class="flex max-h-[var(--available-height)] w-[var(--anchor-width)] flex-col overflow-hidden p-0"
    >
      <PopoverTitle class="sr-only">{{ label }}</PopoverTitle>

      <div ref="contentEl" class="flex min-h-0 flex-1 flex-col">
        <div v-if="props.searchable" class="p-2 pb-1.5">
          <div class="relative">
            <Search
              class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              v-model="query"
              data-search
              class="h-8 pl-8 text-xs"
              :placeholder="placeholder"
              :aria-label="placeholder"
              @keydown="onSearchKeydown"
            />
          </div>
        </div>

        <div
          ref="listEl"
          data-slot="add-scroll"
          class="min-h-0 flex-1 overflow-y-auto px-1 pb-1"
          @keydown="onListKeydown"
        >
          <button
            v-for="(item, i) in filtered"
            :key="item.key"
            type="button"
            data-slot="add-option"
            :data-add-key="item.key"
            :tabindex="i === active ? 0 : -1"
            class="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
            @focus="active = i"
            @click="choose(item.key)"
          >
            <component :is="item.icon" v-if="item.icon" class="size-4 shrink-0 text-[#9ca3af]" />
            {{ item.label }}
          </button>

          <p v-if="!filtered.length" class="px-2 py-4 text-center text-xs text-muted-foreground">
            {{ t('没有匹配的选项') }}
          </p>
        </div>

        <div v-if="fallback" class="shrink-0 border-t border-border p-1">
          <button
            type="button"
            data-slot="add-fallback"
            class="flex h-8 w-full items-center rounded-sm px-2 text-left text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-none"
            @click="runFallback"
          >
            {{ fallback }}
          </button>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
