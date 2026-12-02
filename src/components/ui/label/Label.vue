<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Label as UiLabel } from '@ui-sdk/vue/label'
import { cn } from 'cn'

const props = defineProps<{
  for?: string
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <UiLabel
    data-slot="label"
    :for="props.for"
    :class="
      cn(
        'flex items-center gap-2 text-sm leading-none font-medium select-none',
        'group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50',
        props.class,
      )
    "
  >
    <slot />
  </UiLabel>
</template>
