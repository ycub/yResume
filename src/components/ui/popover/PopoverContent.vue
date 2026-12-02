<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PopoverContent as UiPopoverContent } from '@ui-sdk/vue/popover'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiPopoverContent
    :class="
      cn(
        'z-50 rounded-lg border border-border bg-popover text-popover-foreground shadow-md',
        'origin-(--transform-origin) transition-[opacity,scale] duration-150',
        'data-[starting-style]:scale-95 data-[starting-style]:opacity-0',
        'data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
        props.class,
      )
    "
  >
    <slot />
  </UiPopoverContent>
</template>
