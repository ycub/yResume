<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  Slider as UiSlider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from '@ui-sdk/vue/slider'
import { cn } from 'cn'
import { computed, useAttrs } from 'vue'

/** 单滑块封装：沿用数组形式的 modelValue，内部换算成 ui-sdk 的单值 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue?: number | number[]
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', payload: number[]): void
}>()

const attrs = useAttrs()
const thumbLabel = computed(() => attrs['aria-label'] as string | undefined)
const rootAttrs = computed(() => {
  const { 'aria-label': _label, ...rest } = attrs
  return rest
})
const value = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue[0] : props.modelValue,
)

function onChange(next: number | number[]) {
  emit('update:modelValue', Array.isArray(next) ? next : [next])
}
</script>

<template>
  <UiSlider
    v-bind="rootAttrs"
    :value="value"
    :min="min"
    :max="max"
    :step="step"
    :disabled="disabled"
    :class="cn('relative flex w-full touch-none select-none items-center', props.class)"
    @value-change="onChange"
  >
    <SliderControl class="relative flex h-4 w-full items-center">
      <SliderTrack class="bg-muted relative h-1.5 w-full grow overflow-hidden rounded-full">
        <SliderIndicator class="bg-primary absolute h-full" />
      </SliderTrack>
      <SliderThumb
        :aria-label="thumbLabel"
        class="border-primary bg-background block size-4 shrink-0 rounded-full border shadow-sm transition-[color,box-shadow] hover:ring-4 hover:ring-ring/50 focus-visible:outline-hidden has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-ring/50"
      />
    </SliderControl>
  </UiSlider>
</template>
