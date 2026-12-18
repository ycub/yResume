<script setup lang="ts">
import { Ban, CircleDashed, Search } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import IconGrid from './IconGrid.vue'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { INFO_ICON_OPTIONS, iconComponent } from '@/components/resume/parts/info-icons'
import type { InfoIconKey } from '~/lib/resume-model'
import { t } from '~/lib/i18n'

/** 信息图标选择器：常用图标 + Iconify 在线搜索 */
const props = defineProps<{
  value?: InfoIconKey
  /** 条目标签，用于触发按钮的无障碍名称 */
  label?: string
}>()

const emit = defineEmits<{
  (e: 'select', key: InfoIconKey): void
  (e: 'clear'): void
}>()

interface PickerIcon {
  key: string
  name: string
  icon: ReturnType<typeof iconComponent>
}

const API = 'https://api.iconify.design'
const LIMIT = 120

/** Iconify 名 `lucide:map-pin` → 展示名 `Map Pin` */
function displayName(key: string): string {
  const name = key.slice(key.indexOf(':') + 1).replace(/-/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const common = computed<PickerIcon[]>(() =>
  INFO_ICON_OPTIONS.map((o) => ({
    key: o.key,
    name: t(o.label),
    icon: iconComponent(o.key),
  })),
)

const open = ref(false)
const query = ref('')
const results = ref<PickerIcon[]>([])
const total = ref(0)
const loading = ref(false)
const failed = ref(false)
let requestId = 0

const grid = ref<InstanceType<typeof IconGrid> | null>(null)
const resultGrid = ref<InstanceType<typeof IconGrid> | null>(null)

const currentIcon = computed(() => iconComponent(props.value))
const triggerLabel = computed(() =>
  props.label ? t('更改{name}图标', { name: props.label }) : t('更改信息图标'),
)

watch(open, (opened) => {
  if (!opened) {
    query.value = ''
    return
  }
  void search()
})

watch(query, () => {
  void search()
})

async function search() {
  const id = ++requestId
  const q = query.value.trim()
  if (!q) {
    results.value = []
    total.value = 0
    loading.value = false
    failed.value = false
    return
  }
  loading.value = true
  failed.value = false
  try {
    const res = await fetch(`${API}/search?query=${encodeURIComponent(q)}&limit=${LIMIT}`)
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { icons?: string[]; total?: number }
    if (id !== requestId) return
    results.value = (data.icons ?? []).map((key) => ({
      key,
      name: displayName(key),
      icon: iconComponent(key),
    }))
    total.value = data.total ?? results.value.length
  } catch {
    if (id !== requestId) return
    results.value = []
    total.value = 0
    failed.value = true
  } finally {
    if (id === requestId) loading.value = false
  }
}

function choose(key: string) {
  emit('select', key)
  open.value = false
}

function clear() {
  emit('clear')
  open.value = false
}

function focusSearch() {
  const pop = document
    .querySelector('[data-slot="popover-content"]')
    ?.querySelector<HTMLElement>('[data-search]')
  pop?.focus()
}

function focusFirstGrid() {
  ;(query.value.trim() ? resultGrid.value : grid.value)?.focusFirst()
}

function onSearchEnter(e: KeyboardEvent) {
  if (e.isComposing) return
  const first = results.value[0]
  if (query.value.trim() && first) choose(first.key)
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger
      variant="ghost"
      size="icon-xs"
      class="ml-1.5 shrink-0 text-muted-foreground"
      :title="triggerLabel"
      :aria-label="triggerLabel"
    >
      <component :is="currentIcon || CircleDashed" class="size-3.5" />
    </PopoverTrigger>

    <PopoverContent
      side="bottom"
      align="start"
      :side-offset="6"
      initial-focus="[data-search]"
      class="w-80 p-2"
    >
      <div class="mb-1.5 flex h-5 items-center justify-between gap-2">
        <PopoverTitle class="text-xs text-muted-foreground">{{ t('选择图标') }}</PopoverTitle>
        <button
          v-if="value"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          @click="clear"
        >
          <Ban class="size-3" />{{ t('清除') }}
        </button>
      </div>

      <div class="relative mb-2">
        <Search
          class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          v-model="query"
          data-search
          class="h-8 pl-8 text-xs"
          :placeholder="t('搜索图标（英文，如 github / calendar）')"
          :aria-label="t('搜索图标')"
          @keydown.down.prevent="focusFirstGrid"
          @keydown.enter="onSearchEnter"
        />
      </div>

      <div class="max-h-64 overflow-y-auto">
        <template v-if="!query.trim()">
          <p class="px-0.5 pb-1 text-[11px] text-muted-foreground">{{ t('常用') }}</p>
          <IconGrid
            ref="grid"
            :items="common"
            :value="value"
            :label="t('常用图标')"
            @select="choose"
            @leave-up="focusSearch"
          />
        </template>

        <template v-else>
          <p class="px-0.5 pb-1 text-[11px] text-muted-foreground">
            {{
              loading
                ? t('搜索中…')
                : failed
                  ? t('搜索失败，请检查网络')
                  : total
                    ? t('找到 {count} 个', { count: total })
                    : t('没有匹配的图标')
            }}
          </p>

          <IconGrid
            v-if="results.length"
            ref="resultGrid"
            :items="results"
            :value="value"
            :label="t('搜索结果')"
            @select="choose"
            @leave-up="focusSearch"
          />
          <p
            v-else-if="!loading && !failed"
            class="px-1 py-4 text-center text-xs text-muted-foreground"
          >
            {{ t('换个关键词试试') }}
          </p>

          <p
            v-if="!loading && !failed && total > results.length"
            class="px-0.5 pt-2 text-[11px] text-muted-foreground"
          >
            {{ t('仅显示前 {count} 个，继续输入以缩小范围', { count: results.length }) }}
          </p>
        </template>
      </div>
    </PopoverContent>
  </Popover>
</template>
