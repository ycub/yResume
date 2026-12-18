<script setup lang="ts">
import { Files, Maximize2, Minus, Palette, Plus, ScrollText } from '@lucide/vue'
import { computed, ref, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import ResumeDocument from '~/components/resume/ResumeDocument.vue'
import { t } from '~/lib/i18n'
import { type ResumeData } from '~/lib/resume-model'
import { type Slice } from '~/lib/pagination'
import { A4W, A4H, PAGE_PAD, PAGE_CONTENT_H, computeDocSlices } from '~/lib/pdf/measure'
import {
  DEFAULT_HOVER_COLORS,
  isHexColor,
  resolveTheme,
  type ResumeHoverColors,
} from '~/lib/resume-theme'

const props = defineProps<{ data: ResumeData; contrib?: any }>()
const emit = defineEmits<{
  (e: 'select', id: string, blockId?: string): void
  (e: 'hoverColors', value: ResumeHoverColors): void
}>()
const wrap = ref<HTMLDivElement | null>(null)
const pageEl = ref<HTMLDivElement | null>(null)
const containerW = ref(1000)
const pageH = ref(1123)
const zoom = ref<number | null>(null) // null = 自适应
const mode = ref<'continuous' | 'paged'>('continuous')
const colorOpen = ref(false)

function contentWidth() {
  if (!wrap.value) return 1000
  const style = getComputedStyle(wrap.value)
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
  return Math.max(0, wrap.value.clientWidth - (Number.isFinite(padding) ? padding : 0))
}

const COLOR_WHEEL = 'conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ef4444)'
type HoverColorKey = keyof ResumeHoverColors

const hoverColors = computed(() => resolveTheme(props.data.theme).hoverColors)

function setHoverColor(key: HoverColorKey, e: Event) {
  const value = (e.target as HTMLInputElement).value
  if (!isHexColor(value) || hoverColors.value[key] === value) return
  emit('hoverColors', { ...hoverColors.value, [key]: value })
}

function resetHoverColors() {
  emit('hoverColors', { ...DEFAULT_HOVER_COLORS })
}

// 屏幕分页与打印输出共用这一组切片，保证两者所见即所得
const slices = ref<Slice[]>([{ start: 0, end: PAGE_CONTENT_H }])

const fitScale = computed(() => Math.max(0.2, Math.min(1, containerW.value / A4W)))
const scale = computed(() => zoom.value ?? fitScale.value)

const MIN_ZOOM = 0.2
const MAX_ZOOM = 1.4
const ZOOM_STEP = 0.1

function zoomIn() {
  zoom.value = Math.min(MAX_ZOOM, Math.round((scale.value + ZOOM_STEP) * 100) / 100)
}

function zoomOut() {
  zoom.value = Math.max(MIN_ZOOM, Math.round((scale.value - ZOOM_STEP) * 100) / 100)
}

function onWheel(e: WheelEvent) {
  if (!e.ctrlKey || e.deltaY === 0) return
  e.preventDefault()
  if (e.deltaY < 0) zoomIn()
  else zoomOut()
}

function onKeyDown(e: KeyboardEvent) {
  if (!e.ctrlKey || e.altKey || e.metaKey) return
  const target = e.target as HTMLElement | null
  if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? ''))
    return
  if (e.key === '+' || e.key === '=') {
    e.preventDefault()
    zoomIn()
  } else if (e.key === '-' || e.key === '_') {
    e.preventDefault()
    zoomOut()
  }
}
// 页边距可调（mm）：同时决定预览内边距、每页内容高度与打印 @page 边距
const marginPx = computed(() => resolveTheme(props.data.theme).pageMarginPx)
// 默认 16mm≈60px 时 PAGE_CONTENT_H=990，保留原有 13px 余量以维持默认分页不变
const PAGE_BREATH = A4H - 2 * PAGE_PAD - PAGE_CONTENT_H
const pageContentH = computed(() => Math.max(200, A4H - 2 * marginPx.value - PAGE_BREATH))
const contentH = computed(() => Math.max(0, pageH.value - 2 * marginPx.value))
const pageCount = computed(() => slices.value.length)
const paperSize = computed(() => ({
  width: `${A4W * scale.value}px`,
  height: `${A4H * scale.value}px`,
}))
const pageInner = computed(() => ({
  width: `${A4W}px`,
  height: `${A4H}px`,
  padding: `${marginPx.value}px`,
  transform: `scale(${scale.value})`,
}))

function computeSlices(): Slice[] {
  const doc = pageEl.value?.querySelector('.resume-doc')
  if (!doc) return []
  return computeDocSlices(
    doc,
    scale.value,
    contentH.value,
    pageContentH.value,
    pageContentH.value + 10,
  )
}

function recomputeSlices() {
  slices.value = computeSlices()
}

let ro: ResizeObserver | null = null
onMounted(() => {
  ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === wrap.value) containerW.value = contentWidth()
      else if (entry.target === pageEl.value) {
        pageH.value = pageEl.value?.offsetHeight || A4H
        // 连续模式用不到切片；打印时 getPrintHtml() 会自行重算
        if (mode.value === 'paged') recomputeSlices()
      }
    }
  })
  if (wrap.value) {
    ro.observe(wrap.value)
    containerW.value = contentWidth()
  }
  if (pageEl.value) {
    ro.observe(pageEl.value)
    pageH.value = pageEl.value.offsetHeight || A4H
  }
  nextTick(recomputeSlices)
  window.addEventListener('keydown', onKeyDown)
})
onBeforeUnmount(() => {
  ro?.disconnect()
  window.removeEventListener('keydown', onKeyDown)
})

watch(
  () => props.data,
  () => {
    if (mode.value === 'paged') nextTick(recomputeSlices)
  },
  { deep: true },
)

// 悬停块时块与所属区块一起高亮；点击仍按块优先定位。
function highlightTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  const block = target.closest('[data-block-id]')
  if (block instanceof HTMLElement && wrap.value?.contains(block)) return block
  const section = target.closest('.r-section, .r-header, .r-summary')
  return section instanceof HTMLElement && wrap.value?.contains(section) ? section : null
}

type HoverClass = 'r-hot' | 'r-block-hot'
type HoverTarget = { el: HTMLElement; cls: HoverClass }
let hovered: HoverTarget[] = []

function clearHover() {
  for (const { el, cls } of hovered) el.classList.remove(cls)
  hovered = []
  wrap.value?.querySelectorAll('.r-hot, .r-block-hot').forEach((el) => {
    el.classList.remove('r-hot', 'r-block-hot')
  })
}

function hoverTargets(target: EventTarget | null): HoverTarget[] {
  const el = highlightTarget(target)
  if (!el) return []
  if (!el.hasAttribute('data-block-id')) return [{ el, cls: 'r-hot' }]
  const section = el.closest('.r-section')
  const targets: HoverTarget[] = []
  if (section instanceof HTMLElement && wrap.value?.contains(section)) {
    targets.push({ el: section, cls: 'r-hot' })
  }
  targets.push({ el, cls: 'r-block-hot' })
  return targets
}

function onPointerMove(e: MouseEvent) {
  const next = hoverTargets(e.target)
  if (
    next.length === hovered.length &&
    next.every((t, i) => t.el === hovered[i].el && t.cls === hovered[i].cls)
  )
    return
  clearHover()
  hovered = next
  for (const { el, cls } of hovered) el.classList.add(cls)
}

function onSelectClick(e: MouseEvent) {
  const el = highlightTarget(e.target)
  if (!el) return
  const blockId = el.dataset.blockId
  if (blockId) {
    const sectionId = el.closest('[data-section-id]')?.getAttribute('data-section-id')
    if (sectionId) emit('select', sectionId, blockId)
    return
  }
  const id = el.dataset.sectionId || (el.matches('.r-header, .r-summary') ? 'basics' : '')
  if (id) emit('select', id)
}

function toggleMode() {
  mode.value = mode.value === 'continuous' ? 'paged' : 'continuous'
  nextTick(recomputeSlices)
}

function getDocumentHtml() {
  return pageEl.value?.querySelector('.resume-doc')?.outerHTML ?? ''
}

/** PNG 导出用：始终返回未缩放的源文档容器（分页模式下它离屏但已渲染） */
function getExportNode() {
  return pageEl.value
}

/**
 * 按屏幕分页的同一组切片生成打印 HTML：每页一个固定高度的容器，
 * 浏览器按 break-after 逐页输出，不再自行决定分页点。
 */
function getPrintHtml() {
  const docHtml = getDocumentHtml()
  if (!docHtml) return ''
  recomputeSlices()
  // 预览被隐藏（窄屏）时量不到高度，退回完整文档，交给浏览器按 @page 自动分页
  if (!slices.value.length || !pageEl.value?.offsetHeight) return docHtml
  const n = slices.value.length
  return slices.value
    .map(({ start, end }, i) => {
      const height = Math.max(1, Math.round(end - start))
      const offset = Math.round(start)
      const after = i === n - 1 ? 'auto' : 'page'
      return `<div class="print-page" style="break-after:${after}"><div class="print-clip" style="height:${height}px"><div style="transform:translateY(-${offset}px)">${docHtml}</div></div></div>`
    })
    .join('')
}
defineExpose({ getDocumentHtml, getPrintHtml, getExportNode })
</script>

<template>
  <div
    ref="wrap"
    class="preview-wrap relative h-full overflow-auto bg-[#f4f5f7] p-3 sm:p-6"
    :style="{ '--hover-section': hoverColors.section, '--hover-block': hoverColors.block }"
    @mousemove="onPointerMove"
    @mouseleave="clearHover"
    @click="onSelectClick"
    @wheel="onWheel"
  >
    <!-- 源文档：连续模式直接展示；分页模式离屏，但仍可测量并供导出使用 -->
    <div
      class="mx-auto"
      :class="mode === 'paged' ? 'invisible absolute left-0 top-0' : ''"
      :style="
        mode === 'continuous'
          ? { width: `${A4W * scale}px`, height: `${pageH * scale}px` }
          : undefined
      "
    >
      <div
        ref="pageEl"
        data-testid="preview-source"
        class="relative origin-top-left bg-white shadow-[0_2px_12px_rgba(0,0,0,.08)]"
        :style="{ width: `${A4W}px`, padding: `${marginPx}px`, transform: `scale(${scale})` }"
      >
        <ResumeDocument :data="data" :contrib="contrib" />
      </div>
    </div>

    <!-- 分页模式：每页一个 A4 视口，按切片截取同一份文档 -->
    <div v-if="mode === 'paged'" class="relative mx-auto flex flex-col items-center gap-4">
      <div v-for="(slice, i) in slices" :key="i" class="flex flex-col items-center gap-1.5">
        <div
          data-testid="preview-page"
          class="relative overflow-hidden bg-white shadow-[0_2px_12px_rgba(0,0,0,.08)]"
          :style="paperSize"
        >
          <div class="absolute left-0 top-0 origin-top-left" :style="pageInner">
            <div
              class="overflow-hidden"
              :style="{ height: `${Math.max(1, Math.round(slice.end - slice.start))}px` }"
            >
              <div :style="{ transform: `translateY(-${Math.round(slice.start)}px)` }">
                <ResumeDocument :data="data" :contrib="contrib" />
              </div>
            </div>
          </div>
        </div>
        <span class="text-xs text-[#6b7280]">{{
          t('第 {i} / {n} 页', { i: i + 1, n: pageCount })
        }}</span>
      </div>
    </div>

    <div class="pointer-events-none sticky bottom-3 flex justify-end sm:bottom-12">
      <div
        class="pointer-events-auto flex max-w-full flex-wrap items-center justify-end gap-1 rounded border border-[#e3e5e8] bg-white px-2 py-1 text-xs text-[#6b7280]"
      >
        <button
          type="button"
          class="flex size-8 items-center justify-center pointer-coarse:size-11"
          :title="t('缩小')"
          :aria-label="t('缩小')"
          @click="zoomOut"
        >
          <Minus class="size-3.5" />
        </button>
        <span class="w-10 text-center">{{ Math.round(scale * 100) }}%</span>
        <button
          type="button"
          class="flex size-8 items-center justify-center pointer-coarse:size-11"
          :title="t('放大')"
          :aria-label="t('放大')"
          @click="zoomIn"
        >
          <Plus class="size-3.5" />
        </button>
        <button
          type="button"
          class="flex h-8 items-center gap-1 px-1 pointer-coarse:h-11"
          :title="t('自适应缩放')"
          :aria-label="t('自适应缩放')"
          @click="zoom = null"
        >
          <Maximize2 class="size-3.5" />{{ t('自适应') }}
        </button>
        <span class="mx-1 h-4 border-l border-[#e3e5e8]" />
        <Popover v-model:open="colorOpen">
          <PopoverTrigger
            variant="ghost"
            size="icon-xs"
            class="text-muted-foreground"
            :title="t('悬停高亮颜色')"
            :aria-label="t('悬停高亮颜色')"
          >
            <Palette class="size-3.5" />
          </PopoverTrigger>
          <PopoverContent side="top" align="end" :side-offset="6" class="w-56 p-3">
            <PopoverTitle class="mb-2 text-xs text-muted-foreground">{{
              t('悬停高亮颜色')
            }}</PopoverTitle>
            <div class="space-y-2">
              <label class="flex items-center justify-between gap-2 text-xs">
                <span>{{ t('区块') }}</span>
                <span
                  class="relative size-5 cursor-pointer rounded-full p-[3px] outline-none focus-within:ring-ring focus-within:ring-2 focus-within:ring-offset-1"
                  :style="{ background: COLOR_WHEEL }"
                >
                  <span
                    class="block size-full rounded-full"
                    :style="{ background: hoverColors.section }"
                  />
                  <input
                    type="color"
                    :value="hoverColors.section"
                    :aria-label="t('区块高亮颜色')"
                    class="absolute inset-0 size-full cursor-pointer opacity-0"
                    @input="setHoverColor('section', $event)"
                  />
                </span>
              </label>
              <label class="flex items-center justify-between gap-2 text-xs">
                <span>{{ t('块') }}</span>
                <span
                  class="relative size-5 cursor-pointer rounded-full p-[3px] outline-none focus-within:ring-ring focus-within:ring-2 focus-within:ring-offset-1"
                  :style="{ background: COLOR_WHEEL }"
                >
                  <span
                    class="block size-full rounded-full"
                    :style="{ background: hoverColors.block }"
                  />
                  <input
                    type="color"
                    :value="hoverColors.block"
                    :aria-label="t('块高亮颜色')"
                    class="absolute inset-0 size-full cursor-pointer opacity-0"
                    @input="setHoverColor('block', $event)"
                  />
                </span>
              </label>
            </div>
            <div class="mt-2 flex justify-end border-t border-border pt-2">
              <button
                type="button"
                class="text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                @click="resetHoverColors"
              >
                {{ t('恢复默认') }}
              </button>
            </div>
          </PopoverContent>
        </Popover>
        <button
          type="button"
          class="flex h-8 items-center gap-1 px-1 pointer-coarse:h-11"
          :title="mode === 'paged' ? t('切换为连续预览') : t('切换为分页预览')"
          :aria-label="t('切换预览模式')"
          @click="toggleMode"
        >
          <Files v-if="mode === 'paged'" class="size-3.5" />
          <ScrollText v-else class="size-3.5" />
          {{ mode === 'paged' ? t('分页') : t('连续') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 悬停块时两者同时高亮：颜色可配置，靠实线/虚线与深浅区分层级 */
.preview-wrap :deep(.r-section),
.preview-wrap :deep(.r-header),
.preview-wrap :deep(.r-summary),
.preview-wrap :deep([data-block-id]) {
  border-radius: 8px;
  transition:
    background-color 0.12s ease,
    box-shadow 0.12s ease;
}
.preview-wrap :deep(.r-hot) {
  cursor: pointer;
  background-color: color-mix(in oklab, var(--hover-section, #9ca3af) 7%, transparent);
  box-shadow: 0 0 0 6px color-mix(in oklab, var(--hover-section, #9ca3af) 7%, transparent);
  outline: 1px solid color-mix(in oklab, var(--hover-section, #9ca3af) 28%, transparent);
  outline-offset: 5px;
}
.preview-wrap :deep(.r-block-hot) {
  cursor: pointer;
  background-color: color-mix(in oklab, var(--hover-block, #93c5fd) 12%, transparent);
  box-shadow: 0 0 0 4px color-mix(in oklab, var(--hover-block, #93c5fd) 10%, transparent);
  outline: 2px dashed color-mix(in oklab, var(--hover-block, #93c5fd) 80%, #111827);
  outline-offset: 2px;
}
</style>
