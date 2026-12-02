<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CollapsibleTrigger as UiTrigger } from '@ui-sdk/vue/collapsible'
import { cn } from 'cn'

// 分组标题即折叠触发器；展开时旋转末尾的箭头（直接子 svg）
defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <UiTrigger
    v-bind="$attrs"
    :class="
      cn(
        'flex w-full items-center justify-between gap-2 rounded-md py-0.5 text-left text-[11px] font-semibold tracking-wide text-foreground/70 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&[aria-expanded=true]>svg]:rotate-180',
        props.class,
      )
    "
  >
    <slot />
  </UiTrigger>
</template>
