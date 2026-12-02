<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PopoverTitle as UiPopoverTitle } from '@ui-sdk/vue/popover'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiPopoverTitle :class="cn('font-medium', props.class)">
    <slot />
  </UiPopoverTitle>
</template>
