<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MenuItem as UiMenuItem } from '@ui-sdk/vue/menu'
import { cn } from 'cn'

const props = defineProps<{
  value?: string
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiMenuItem
    :value="value"
    :disabled="disabled"
    :class="
      cn(
        'relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none',
        'data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        '[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[#9ca3af]',
        props.class,
      )
    "
  >
    <slot />
  </UiMenuItem>
</template>
