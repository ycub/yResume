<script setup lang="ts">
import { computed } from 'vue'
import { toast } from '@ui-sdk/vue/toast'
import {
  BLOCK_KIND_LABELS,
  ENTRY_FIELDS,
  PROJECT_FIELDS,
  sectionColumn,
  sectionOf,
  splitInputLines,
  splitTextLines,
  type BlockKind,
  type FieldDef,
  type ResumeData,
  type SectionBlock,
  type SectionColumn,
} from '../../lib/resume-model'
import { resolveTheme } from '../../lib/resume-theme'
import { useResumeClipboard } from '../../lib/resume-clipboard'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field, FieldLabel } from '@/components/ui/field'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import ItemActions from './ItemActions.vue'
import AddPicker from './AddPicker.vue'
import MarkdownEditor from './MarkdownEditor.vue'

const props = defineProps<{ data: ResumeData; sectionId: string; editor: any }>()

const section = computed(() => sectionOf(props.data, props.sectionId))
const blocks = computed<SectionBlock[]>(() => section.value?.blocks ?? [])
const blockKinds: BlockKind[] = ['text', 'entry', 'project']
const { clipboard } = useResumeClipboard()
const addItems = computed(() => {
  const items: { key: string; label: string }[] = blockKinds.map((kind) => ({
    key: kind,
    label: BLOCK_KIND_LABELS[kind],
  }))
  const entry = clipboard.value
  if (entry?.kind === 'block') {
    items.unshift({
      key: 'paste',
      label: `粘贴块：${entry.label}${entry.source ? `（来自 ${entry.source}）` : ''}`,
    })
  }
  return items
})
const isColumns = computed(() => resolveTheme(props.data.theme).layout === 'columns')
const column = computed<SectionColumn>(() =>
  section.value ? sectionColumn(section.value) : 'right',
)

const fieldsOf = (b: SectionBlock): FieldDef[] => {
  if (b.kind === 'project') return PROJECT_FIELDS
  if (b.kind === 'entry') return ENTRY_FIELDS
  return []
}
const placeholderOf = (b: SectionBlock): string =>
  b.kind === 'project'
    ? '项目描述与要点，一行一条，可用工具条设置格式'
    : '一行一个要点，可用工具条设置格式'
const textOf = (b: SectionBlock): string => b.lines.join('\n')

function setTitle(e: Event) {
  props.editor.setSectionTitle(props.sectionId, (e.target as HTMLInputElement).value)
}

function setColumn(value: string) {
  if (value === 'left' || value === 'right') props.editor.setSectionColumn(props.sectionId, value)
}

function copyBlock(b: SectionBlock) {
  if (props.editor.copyBlock(props.sectionId, b.id)) toast.success('已复制块')
}

function addBlockItem(key: string) {
  if (key === 'paste') {
    props.editor.pasteBlock(props.sectionId)
    return
  }
  props.editor.addBlock(props.sectionId, key as BlockKind)
}

function onTextInput(b: SectionBlock, value: string) {
  props.editor.setTextLines(props.sectionId, b.id, splitInputLines(value))
}

function onTextBlur(b: SectionBlock, e: Event) {
  const el = e.target as HTMLTextAreaElement
  const lines = splitTextLines(el.value)
  props.editor.setTextLines(props.sectionId, b.id, lines)
  el.value = lines.join('\n')
}
</script>

<template>
  <div v-if="section" class="space-y-3">
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">区块标题</FieldLabel>
      <Input :model-value="section.title" placeholder="区块标题" @change="setTitle" />
    </Field>

    <Field v-if="isColumns">
      <FieldLabel class="text-xs font-normal text-muted-foreground">分栏</FieldLabel>
      <ToggleGroup
        type="single"
        :model-value="column"
        size="sm"
        variant="outline"
        aria-label="区块分栏"
        @update:model-value="(v) => setColumn(v as string)"
      >
        <ToggleGroupItem value="left" class="px-3 text-xs">左栏</ToggleGroupItem>
        <ToggleGroupItem value="right" class="px-3 text-xs">右栏</ToggleGroupItem>
      </ToggleGroup>
    </Field>

    <div class="divide-y divide-border">
      <div
        v-for="(b, i) in blocks"
        :key="b.id"
        class="-mx-2 px-2 py-2 transition-colors hover:bg-muted/40 focus-within:bg-muted/40"
        :data-block-id="b.id"
      >
        <div class="mb-1.5 flex items-center justify-end gap-1">
          <span class="mr-auto select-none text-xs text-muted-foreground"
            >{{ i + 1 }} · {{ BLOCK_KIND_LABELS[b.kind] }}</span
          >
          <ItemActions
            size="icon-xs"
            suffix="块"
            :can-up="i > 0"
            :can-down="i < blocks.length - 1"
            copy-label="复制块"
            remove-label="删除块"
            @up="editor.moveBlock(sectionId, i, i - 1)"
            @down="editor.moveBlock(sectionId, i, i + 1)"
            @copy="copyBlock(b)"
            @remove="editor.removeBlock(sectionId, b.id)"
          />
        </div>

        <div v-if="b.kind !== 'text'" class="grid gap-1.5">
          <Input
            v-for="f in fieldsOf(b).filter((f) => f.type === 'text')"
            :key="f.key"
            v-model="(b as any)[f.key]"
            class="h-8 text-xs"
            :placeholder="f.placeholder || f.label"
            :title="(b as any)[f.key]"
          />
          <Textarea
            v-for="f in fieldsOf(b).filter((f) => f.type === 'textarea')"
            :key="f.key"
            v-model="(b as any)[f.key]"
            class="min-h-14 text-xs"
            :placeholder="f.placeholder || f.label"
            :title="(b as any)[f.key]"
          />
        </div>

        <div :class="{ 'mt-1.5': b.kind !== 'text' }">
          <MarkdownEditor
            class="min-h-28 text-xs"
            :model-value="textOf(b)"
            :placeholder="placeholderOf(b)"
            @update:model-value="(value) => onTextInput(b, value)"
            @blur="onTextBlur(b, $event)"
          />
        </div>
      </div>
    </div>

    <p v-if="!blocks.length" class="text-xs text-muted-foreground">
      还没有内容块，添加后可自由组合文本、条目与项目。
    </p>

    <AddPicker label="添加块" :items="addItems" :searchable="false" @select="addBlockItem" />
  </div>
</template>
