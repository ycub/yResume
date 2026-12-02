<script setup lang="ts">
import { AlertDialog as UiAlertDialog } from '@ui-sdk/vue/alert-dialog'

const props = withDefaults(
  defineProps<{
    open?: boolean
  }>(),
  { open: undefined },
)

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()
</script>

<template>
  <UiAlertDialog :open="props.open" @update:open="(value: boolean) => emit('update:open', value)">
    <slot />
  </UiAlertDialog>
</template>
