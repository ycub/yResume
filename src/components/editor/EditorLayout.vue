<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import OutlinePanel from './OutlinePanel.vue'
import StylePanel from './StylePanel.vue'
import SectionEditorPane from './SectionEditorPane.vue'
import ResumePreview from './ResumePreview.vue'
import type { useResumeEditor } from '~/composables/useResumeEditor'
import type { ContribResult } from '~/lib/contrib'
import { t } from '~/lib/i18n'
import type { ResumeData } from '~/lib/resume-model'
import type { ResumeHoverColors } from '~/lib/resume-theme'

type EditorView = 'edit' | 'style' | 'preview'
type ResumeEditor = ReturnType<typeof useResumeEditor>

const props = defineProps<{
  data: ResumeData
  editor: ResumeEditor
  active: string
  title: string
  focusedBlock?: string | null
  focusNonce?: number
  contrib?: ContribResult | null
  leftCollapsed: boolean
  rightCollapsed: boolean
}>()
const emit = defineEmits<{
  (e: 'select', id: string, blockId?: string): void
  (e: 'composing', value: boolean): void
  (e: 'hoverColors', value: ResumeHoverColors): void
  (e: 'toggleLeft'): void
  (e: 'toggleRight'): void
}>()

function useMediaQuery(query: string) {
  const matches = shallowRef(false)
  if (typeof window === 'undefined' || !window.matchMedia) return matches
  const media = window.matchMedia(query)
  matches.value = media.matches
  const onChange = (event: MediaQueryListEvent) => (matches.value = event.matches)
  media.addEventListener?.('change', onChange)
  onBeforeUnmount(() => media.removeEventListener?.('change', onChange))
  return matches
}

const phone = useMediaQuery('(max-width: 767px)')
const tablet = useMediaQuery('(min-width: 768px) and (max-width: 1279px)')
const desktop = computed(() => !phone.value && !tablet.value)
const view = shallowRef<EditorView>('edit')
const preview = useTemplateRef<InstanceType<typeof ResumePreview>>('preview')
const outline = useTemplateRef<HTMLDetailsElement>('outline')

const views = computed<{ value: EditorView; label: string }[]>(() => [
  { value: 'edit', label: t('编辑') },
  { value: 'style', label: t('样式') },
  { value: 'preview', label: t('预览') },
])

function setView(value: unknown) {
  if (value === 'edit' || value === 'style' || value === 'preview') view.value = value
}

function selectFromPreview(id: string, blockId?: string) {
  if (!desktop.value) view.value = 'edit'
  emit('select', id, blockId)
}

watch(desktop, (isDesktop) => {
  if (!isDesktop) return
  const activeElement = document.activeElement
  if (activeElement instanceof HTMLElement) activeElement.blur()
})

defineExpose({
  getExportNode: () => preview.value?.getExportNode() ?? null,
})
</script>

<template>
  <div
    class="flex min-h-0 min-w-0 flex-1 overflow-x-hidden"
    :class="phone ? 'flex-col' : 'flex-row'"
  >
    <aside
      v-if="!phone"
      data-panel="left"
      class="shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-border bg-background transition-[width] duration-200"
      :class="leftCollapsed ? 'hidden' : 'md:flex md:w-60 xl:w-[280px]'"
    >
      <div class="p-3">
        <OutlinePanel
          :data="data"
          :editor="editor"
          :active="active"
          @select="emit('select', $event)"
        />
      </div>
      <div v-if="desktop" class="border-t border-border p-3">
        <p class="mb-2 text-xs font-semibold">{{ t('布局与样式') }}</p>
        <StylePanel :data="data" :editor="editor" />
      </div>
    </aside>

    <main class="flex min-h-0 min-w-0 flex-1 flex-col xl:flex-row">
      <div
        v-if="tablet"
        class="flex shrink-0 items-center border-b border-border bg-background px-3 py-2"
      >
        <ToggleGroup
          type="single"
          :model-value="view"
          size="sm"
          variant="outline"
          :aria-label="t('工作区视图')"
          @update:model-value="setView"
        >
          <ToggleGroupItem v-for="item in views" :key="item.value" :value="item.value" class="px-4">
            {{ item.label }}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div
        v-if="!desktop && view === 'edit'"
        data-panel="edit"
        class="min-h-0 flex-1 overflow-y-auto p-3"
      >
        <details ref="outline" class="mb-4 rounded-lg border border-border bg-white lg:hidden">
          <summary class="cursor-pointer px-3 py-2.5 text-sm font-medium">
            {{ t('区块与排序') }}
          </summary>
          <div class="border-t border-border p-3">
            <OutlinePanel
              :data="data"
              :editor="editor"
              :active="active"
              @select="
                (id) => {
                  emit('select', id)
                  if (outline) outline.open = false
                }
              "
            />
          </div>
        </details>
        <SectionEditorPane
          :data="data"
          :active="active"
          :title="title"
          :editor="editor"
          :focused-block="focusedBlock"
          :focus-nonce="focusNonce"
          @composing="emit('composing', $event)"
        />
      </div>

      <div
        v-if="!desktop && view === 'style'"
        data-panel="style"
        class="min-h-0 flex-1 overflow-y-auto p-3"
      >
        <StylePanel :data="data" :editor="editor" />
      </div>

      <div
        data-panel="preview"
        class="min-h-0 min-w-0 flex-1"
        :class="desktop || view === 'preview' ? 'block' : 'hidden'"
      >
        <ResumePreview
          ref="preview"
          :data="data"
          :contrib="contrib"
          @select="selectFromPreview"
          @hover-colors="emit('hoverColors', $event)"
        />
      </div>

      <aside
        v-if="desktop && !rightCollapsed"
        data-panel="right"
        class="w-[340px] min-w-0 shrink overflow-x-hidden overflow-y-auto border-l border-border bg-background"
      >
        <div class="min-w-0 p-3">
          <SectionEditorPane
            :data="data"
            :active="active"
            :title="title"
            :editor="editor"
            :focused-block="focusedBlock"
            :focus-nonce="focusNonce"
            @composing="emit('composing', $event)"
          />
        </div>
      </aside>
    </main>

    <nav
      v-if="phone"
      class="mobile-view-nav shrink-0 border-t border-border bg-background px-3 py-1.5"
      :aria-label="t('编辑器视图')"
    >
      <ToggleGroup
        type="single"
        :model-value="view"
        size="sm"
        variant="outline"
        class="w-full"
        :aria-label="t('移动端视图')"
        @update:model-value="setView"
      >
        <ToggleGroupItem
          v-for="item in views"
          :key="item.value"
          :value="item.value"
          class="h-11 flex-1 text-xs"
        >
          {{ item.label }}
        </ToggleGroupItem>
      </ToggleGroup>
    </nav>
  </div>
</template>

<style scoped>
@media (max-width: 767px) {
  html[data-keyboard] .mobile-view-nav {
    display: none;
  }
}
</style>
