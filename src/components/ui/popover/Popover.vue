<script setup lang="ts">
import { Popover as UiPopover } from '@ui-sdk/vue/popover'

// Boolean prop 缺省保持 undefined，避免被归一成受控关闭
const props = withDefaults(
  defineProps<{
    open?: boolean
    modal?: boolean | 'trap-focus'
  }>(),
  { open: undefined, modal: undefined },
)

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()
</script>

<template>
  <UiPopover
    :open="props.open"
    :modal="props.modal"
    @update:open="(value: boolean) => emit('update:open', value)"
  >
    <slot />
  </UiPopover>
</template>
