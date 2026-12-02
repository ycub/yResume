<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ToggleGroup as UiToggleGroup } from '@ui-sdk/vue/toggle'
import { cn } from 'cn'
import { computed, provide } from 'vue'
import type { ToggleGroupStyle, ToggleVariants } from '.'

const props = withDefaults(
  defineProps<{
    /** single：值是一个字符串；multiple：值是字符串数组 */
    type?: 'single' | 'multiple'
    modelValue?: string | string[]
    disabled?: boolean
    variant?: ToggleVariants['variant']
    size?: ToggleVariants['size']
    class?: HTMLAttributes['class']
  }>(),
  {
    type: 'single',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', payload: string | string[]): void
}>()

provide<ToggleGroupStyle>('toggleGroupStyle', {
  variant: props.variant,
  size: props.size,
})

const values = computed<string[]>(() => {
  const value = props.modelValue
  if (Array.isArray(value)) return value
  return value ? [value] : []
})

function onChange(next: string[]) {
  emit('update:modelValue', props.type === 'multiple' ? next : (next[0] ?? ''))
}
</script>

<template>
  <UiToggleGroup
    data-slot="toggle-group"
    :data-size="size"
    :data-variant="variant"
    :value="values"
    :multiple="type === 'multiple'"
    :disabled="disabled"
    :class="cn('flex w-fit items-center', props.class)"
    @value-change="onChange"
  >
    <slot />
  </UiToggleGroup>
</template>
