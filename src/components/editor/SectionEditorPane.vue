<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import BasicsForm from './BasicsForm.vue'
import SectionForm from './SectionForm.vue'
import type { ResumeData } from '~/lib/resume-model'

/**
 * 右栏 / 窄屏表单区：标题 + 当前选中区块的表单。
 * 宽屏右栏与窄屏左栏是同一块内容，抽出来避免两份标记各自演进。
 */
const props = defineProps<{
  data: ResumeData
  active: string
  title: string
  editor: any
  focusedBlock?: string | null
  focusNonce?: number
}>()
const emit = defineEmits<{ (e: 'composing', value: boolean): void }>()
const root = ref<HTMLDivElement | null>(null)

watch(
  () => [props.focusedBlock, props.focusNonce] as const,
  async ([blockId]) => {
    if (!blockId) return
    await nextTick()
    const card = Array.from(
      root.value?.querySelectorAll<HTMLElement>('[data-block-id]') ?? [],
    ).find((el) => el.dataset.blockId === blockId)
    if (!card) return
    card.scrollIntoView({ block: 'center', behavior: 'smooth' })
    card.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true })
  },
  { immediate: true },
)

// 文字输入不经过 editor 方法，聚焦输入框时先记一步快照，让文本编辑可撤销
function onFieldFocus(e: FocusEvent) {
  const el = e.target as HTMLElement | null
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
    props.editor.snapshot('field', 600)
  }
}
</script>

<template>
  <div
    ref="root"
    class="min-w-0 max-w-full overflow-x-hidden"
    @focusin="onFieldFocus"
    @compositionstart="emit('composing', true)"
    @compositionend="emit('composing', false)"
  >
    <h2 class="mb-2 text-sm font-semibold">{{ title }}</h2>
    <BasicsForm v-if="active === 'basics'" :data="data" :editor="editor" />
    <SectionForm v-else :data="data" :section-id="active" :editor="editor" />
  </div>
</template>
