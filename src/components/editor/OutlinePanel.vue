<script setup lang="ts">
import { Copy, GripVertical, Trash2 } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { toast } from '@ui-sdk/vue/toast'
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
import { useResumeClipboard } from '../../lib/resume-clipboard'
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

function addTemplate(t: SectionTemplate) {
  const id = props.editor.addSection(t.id)
  if (id) emit('select', id)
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
function copySection(id: string) {
  if (props.editor.copySection(id)) toast.success('已复制区块')
}

const { clipboard } = useResumeClipboard()
const sectionItems = computed(() => {
  const items = ADDABLE_SECTION_TEMPLATES.map((t) => ({ key: t.id, label: t.label }))
  const entry = clipboard.value
  if (entry?.kind === 'section') {
    const count = (entry.payload as { blocks?: unknown[] }).blocks?.length ?? 0
    items.unshift({
      key: 'paste',
      label: `粘贴区块：${entry.label}（${count} 个块）`,
    })
  }
  return items
})

function addItem(key: string) {
  if (key === 'paste') {
    const id = props.editor.pasteSection()
    if (id) emit('select', id)
    return
  }
  addTemplate(SECTION_TEMPLATES.find((t) => t.id === key)!)
}
const isHidden = (id: string) => sectionOf(props.data, id)?.hidden === true
const titleOf = (id: string) => sectionOf(props.data, id)?.title || '自定义区块'

// 供测试断言拖拽→回写链路（不改变运行时行为）
defineExpose({ order })
</script>

<template>
  <div>
    <h2 class="mb-2 text-sm font-semibold">区块</h2>
    <button
      type="button"
      class="-mx-2 flex min-h-11 w-[calc(100%+1rem)] max-w-full cursor-pointer items-center gap-2 border-b border-border px-2 py-2 text-left transition-colors hover:bg-accent/60"
      :class="{ 'bg-accent/70': active === 'basics' }"
      :aria-current="active === 'basics' ? 'true' : undefined"
      @click="emit('select', 'basics')"
    >
      <span class="flex-1 text-sm">基本信息</span>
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
          :aria-label="`拖动 ${titleOf(sid)} 排序`"
          :title="`拖动或用上下方向键调整 ${titleOf(sid)} 顺序`"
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
          :aria-label="`${titleOf(sid)} 显示开关`"
          @update:model-value="(v: boolean) => editor.toggleSection(sid, v)"
        />
        <Button
          variant="ghost"
          size="icon-xs"
          class="size-8 text-muted-foreground"
          :title="`复制 ${titleOf(sid)}`"
          :aria-label="`复制 ${titleOf(sid)}`"
          @click.stop="copySection(sid)"
          ><Copy
        /></Button>
        <Button
          variant="ghost"
          size="icon-xs"
          class="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          title="删除区块"
          :aria-label="`删除 ${titleOf(sid)}`"
          @click.stop="removeSection(sid)"
          ><Trash2
        /></Button>
      </li>
    </ul>
    <AddPicker
      class="mt-2"
      label="添加区块"
      :items="sectionItems"
      fallback="空白区块"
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
