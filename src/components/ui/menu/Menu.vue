<script setup lang="ts">
import { Menu as UiMenu } from '@ui-sdk/vue/menu'

// Boolean prop 缺省会被 Vue 归一成 false；显式 undefined 才能保持非受控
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
  <UiMenu :open="props.open" @update:open="(value: boolean) => emit('update:open', value)">
    <slot />
  </UiMenu>
</template>
