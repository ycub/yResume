<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FieldLabel as UiFieldLabel } from '@ui-sdk/vue/field'
import { cn } from 'cn'

/** 场内的标签由 Field 自动关联控件；Field 外单独使用请改用 ui/label */
const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiFieldLabel
    data-slot="field-label"
    :class="cn('flex w-fit gap-2 leading-snug group-data-[disabled]/field:opacity-50', props.class)"
  >
    <slot />
  </UiFieldLabel>
</template>
