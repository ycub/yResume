<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'
import type { SelectOption } from './types'

/**
 * 原生 `<select>` 的统一外观。设置面板这种「一行一个下拉、十几个并排」的场景
 * 用原生控件比弹层 Select 更紧凑、键盘行为也更可预期；
 * 需要下拉富样式（图标、分组）时再换 `@ui-sdk/vue/select`。
 */
const props = defineProps<{
  modelValue?: string | number | null
  options?: SelectOption[]
  ariaLabel?: string
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: any): void }>()

/** 把 DOM 里的字符串还原成选项原本的类型（数字类设置项不会变成字符串） */
function onChange(e: Event) {
  const raw = (e.target as HTMLSelectElement).value
  const hit = props.options?.find((o) => String(o.value) === raw)
  emit('update:modelValue', hit ? hit.value : raw)
}
</script>

<template>
  <select
    data-slot="native-select"
    :value="modelValue ?? ''"
    :aria-label="ariaLabel"
    :class="
      cn(
        'h-8 w-full rounded-md border border-[#e3e5e8] bg-white px-2 text-xs text-[#111827] transition-colors',
        'outline-none hover:border-[#c7cdd6] focus-visible:border-[#9ca3af]',
        props.class,
      )
    "
    @change="onChange"
  >
    <slot>
      <option v-for="o in options" :key="o.value" :value="o.value" :style="o.style">
        {{ o.label }}
      </option>
    </slot>
  </select>
</template>
