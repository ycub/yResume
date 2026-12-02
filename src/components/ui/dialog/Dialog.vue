<script setup lang="ts">
import { Dialog as UiDialog } from '@ui-sdk/vue/dialog'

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
  <UiDialog
    :open="props.open"
    :modal="props.modal"
    @update:open="(value: boolean) => emit('update:open', value)"
  >
    <slot />
  </UiDialog>
</template>
