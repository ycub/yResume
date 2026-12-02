<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Textarea as UiTextarea } from '@ui-sdk/vue/textarea'
import { cn } from 'cn'

const props = defineProps<{
  modelValue?: string | number
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', payload: string): void
}>()
</script>

<template>
  <UiTextarea
    data-slot="textarea"
    :value="modelValue === undefined ? undefined : String(modelValue)"
    :class="
      cn(
        'border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 flex min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        props.class,
      )
    "
    @value-change="(value: string) => emit('update:modelValue', value)"
  />
</template>
