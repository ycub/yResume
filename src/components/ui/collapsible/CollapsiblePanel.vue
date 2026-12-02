<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CollapsiblePanel as UiPanel } from '@ui-sdk/vue/collapsible'
import { cn } from 'cn'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <UiPanel v-bind="$attrs" :class="cn('space-y-2', props.class)">
    <slot />
  </UiPanel>
</template>
