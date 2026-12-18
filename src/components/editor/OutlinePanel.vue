<script setup lang="ts">
import { GripVertical, Trash2 } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { toast } from '~/lib/toast'
import { useSortable } from '@vueuse/integrations/useSortable'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import {
  ADDABLE_SECTION_TEMPLATES,
  SECTION_TEMPLATES,
  sectionOf,
  type ResumeData,
  type SectionTemplate,
} from '../../lib/resume-model'
import { t } from '~/lib/i18n'
import AddPicker from './AddPicker.vue'

type PanelId = string
const props = defineProps<{ data: ResumeData; editor: any; active: PanelId }>()
const emit = defineEmits<{ (e: 'select', id: PanelId): void }>()

const order = ref<string[]>(props.data.sections.map((s) => s.id))
watch(
  () => props.data.sections.map((s) => s.id).join(),
  () => {
    order.value = props.data.sections.map((s) => s.id)
  },
)

const listEl = ref<HTMLElement | null>(null)
useSortable(listEl, order, {
  draggable: 'li',
  handle: '.drag-handle',
  filter: 'button:not(.drag-handle), [role="switch"], input, textarea, select',
  preventOnFilter: false,
  animation: 150,
  forceFallback: true,
  fallbackOnBody: true,
  fallbackTolerance: 4,
  ghostClass: 'outline-ghost',
  chosenClass: 'outline-chosen',
  dragClass: 'outline-drag',
  watchElement: true,
})
watch(
  order,
  (v) => {
    props.editor.reorderSections([...v])
  },
  { deep: true },
)

function addTemplate(template: SectionTemplate) {
  const id = props.editor.addSection(template.id)
  if (id) emit('select', id)
  else
    toast.error(
      t('已有「{name}」区块，同一份简历里每个区块只能有一个', { name: t(template.title) }),
    )
}
function addBlank() {
  const id = props.editor.addSection()
  if (id) emit('select', id)
}
function moveSection(id: string, offset: number) {
  const from = order.value.indexOf(id)
  const to = from + offset
  if (from < 0 || to < 0 || to >= order.value.length) return
  const next = [...order.value]
  next.splice(from, 1)
  next.splice(to, 0, id)
  order.value = next
}

function removeSection(id: string) {
  props.editor.removeSection(id)
  if (props.active === id) emit('select', 'basics')
}
// 同一份简历每个区块只允许一个：已存在的模板区块不再出现在添加菜单里
const sectionItems = computed(() => {
  const titles = new Set(props.data.sections.map((s) => s.title))
  return ADDABLE_SECTION_TEMPLATES.filter(
    (template) => !titles.has(template.title) && !titles.has(t(template.title)),
  ).map((template) => ({
    key: template.id,
    label: t(template.label),
  }))
})

function addItem(key: string) {
  addTemplate(SECTION_TEMPLATES.find((template) => template.id === key)!)
}
const isHidden = (id: string) => sectionOf(props.data, id)?.hidden === true
const titleOf = (id: string) => sectionOf(props.data, id)?.title || t('自定义区块')

// 供测试断言拖拽→回写链路（不改变运行时行为）
defineExpose({ order })
</script>

<template>
  <div>
    <h2 class="mb-2 text-sm font-semibold">{{ t('区块') }}</h2>
    <button
      type="button"
      class="-mx-2 flex min-h-11 w-[calc(100%+1rem)] max-w-full cursor-pointer items-center gap-2 border-b border-border px-2 py-2 text-left transition-colors hover:bg-accent/60"
      :class="{ 'bg-accent/70': active === 'basics' }"
      :aria-current="active === 'basics' ? 'true' : undefined"
      @click="emit('select', 'basics')"
    >
      <span class="flex-1 text-sm">{{ t('基本信息') }}</span>
    </button>
    <ul ref="listEl" class="divide-y divide-border">
      <li
        v-for="sid in order"
        :key="sid"
        class="flex min-h-11 items-center gap-1 px-1 transition-colors hover:bg-accent/60"
        :class="{
          'opacity-55': isHidden(sid),
          'bg-accent/70': active === sid,
        }"
      >
        <Button
          variant="ghost"
          size="icon-sm"
          class="drag-handle size-8 shrink-0 cursor-grab text-muted-foreground/70 hover:bg-accent hover:text-foreground active:cursor-grabbing pointer-coarse:size-11"
          :aria-label="t('拖动 {name} 排序', { name: titleOf(sid) })"
          :title="t('拖动或用上下方向键调整 {name} 顺序', { name: titleOf(sid) })"
          @keydown.up.prevent="moveSection(sid, -1)"
          @keydown.down.prevent="moveSection(sid, 1)"
        >
          <GripVertical class="size-4" />
        </Button>
        <button
          type="button"
          class="min-w-0 flex-1 truncate py-2 text-left text-sm"
          :title="titleOf(sid)"
          :aria-current="active === sid ? 'true' : undefined"
          @click="emit('select', sid)"
        >
          {{ titleOf(sid) }}
        </button>
        <Switch
          :model-value="!isHidden(sid)"
          :aria-label="t('{name} 显示开关', { name: titleOf(sid) })"
          @update:model-value="(v: boolean) => editor.toggleSection(sid, v)"
        />
        <Button
          variant="ghost"
          size="icon-xs"
          class="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          :title="t('删除区块')"
          :aria-label="t('删除 {name}', { name: titleOf(sid) })"
          @click.stop="removeSection(sid)"
          ><Trash2
        /></Button>
      </li>
    </ul>
    <AddPicker
      class="mt-2"
      :label="t('添加区块')"
      :items="sectionItems"
      :fallback="t('空白区块')"
      @select="addItem"
      @fallback="addBlank"
    />
  </div>
</template>

<style scoped>
.outline-ghost {
  opacity: 0.4;
}

.outline-chosen {
  background: var(--accent);
}

.outline-drag {
  cursor: grabbing;
  box-shadow: 0 8px 24px rgb(0 0 0 / 18%);
}
</style>
