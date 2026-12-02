<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ToolbarButton as UiToolbarButton } from '@ui-sdk/vue/toolbar'
import { cn } from 'cn'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <UiToolbarButton
    data-slot="toolbar-button"
    :class="
      cn(
        'inline-flex size-6 items-center justify-center rounded text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
        props.class,
      )
    "
  >
    <slot />
  </UiToolbarButton>
</template>
