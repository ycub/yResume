<script setup lang="ts">
import { computed } from 'vue'
import { toast } from '~/lib/toast'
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
import { t } from '~/lib/i18n'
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
const addItems = computed(() =>
  blockKinds.map((kind) => ({
    key: kind,
    label: t(BLOCK_KIND_LABELS[kind]),
  })),
)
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
    ? t('项目描述与要点，一行一条，可用工具条设置格式')
    : t('一行一个要点，可用工具条设置格式')
const textOf = (b: SectionBlock): string => b.lines.join('\n')

function setTitle(e: Event) {
  const input = e.target as HTMLInputElement
  const next = input.value.trim()
  if (next && props.editor.isSectionTitleTaken?.(props.sectionId, next)) {
    toast.error(t('已有「{name}」区块，同一份简历里每个区块只能有一个', { name: next }))
    input.value = section.value?.title ?? ''
    return
  }
  props.editor.setSectionTitle(props.sectionId, next)
  if (section.value) input.value = section.value.title
}

function setColumn(value: string) {
  if (value === 'left' || value === 'right') props.editor.setSectionColumn(props.sectionId, value)
}

function addBlockItem(key: string) {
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
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{ t('区块标题') }}</FieldLabel>
      <Input :model-value="section.title" :placeholder="t('区块标题')" @change="setTitle" />
    </Field>

    <Field v-if="isColumns">
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{ t('分栏') }}</FieldLabel>
      <ToggleGroup
        type="single"
        :model-value="column"
        size="sm"
        variant="outline"
        :aria-label="t('区块分栏')"
        @update:model-value="(v) => setColumn(v as string)"
      >
        <ToggleGroupItem value="left" class="px-3 text-xs">{{ t('左栏') }}</ToggleGroupItem>
        <ToggleGroupItem value="right" class="px-3 text-xs">{{ t('右栏') }}</ToggleGroupItem>
      </ToggleGroup>
    </Field>

    <div class="divide-y divide-border">
      <div
        v-for="(b, i) in blocks"
        :key="b.id"
        class="py-2 transition-colors hover:bg-muted/40 focus-within:bg-muted/40"
        :data-block-id="b.id"
      >
        <div class="mb-1.5 flex items-center justify-end gap-1">
          <span class="mr-auto select-none text-xs text-muted-foreground"
            >{{ i + 1 }} · {{ t(BLOCK_KIND_LABELS[b.kind]) }}</span
          >
          <ItemActions
            size="icon-xs"
            suffix="块"
            :can-up="i > 0"
            :can-down="i < blocks.length - 1"
            remove-label="删除块"
            @up="editor.moveBlock(sectionId, i, i - 1)"
            @down="editor.moveBlock(sectionId, i, i + 1)"
            @remove="editor.removeBlock(sectionId, b.id)"
          />
        </div>

        <div v-if="b.kind !== 'text'" class="grid min-w-0 gap-1.5">
          <Input
            v-for="f in fieldsOf(b).filter((f) => f.type === 'text')"
            :key="f.key"
            v-model="(b as any)[f.key]"
            class="h-8 min-w-0 text-xs"
            :placeholder="t(f.placeholder || f.label)"
            :title="(b as any)[f.key]"
          />
          <Textarea
            v-for="f in fieldsOf(b).filter((f) => f.type === 'textarea')"
            :key="f.key"
            v-model="(b as any)[f.key]"
            class="min-h-14 min-w-0 text-xs"
            :placeholder="t(f.placeholder || f.label)"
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
      {{ t('还没有内容块，添加后可自由组合文本、条目与项目。') }}
    </p>

    <AddPicker :label="t('添加块')" :items="addItems" :searchable="false" @select="addBlockItem" />
  </div>
</template>
