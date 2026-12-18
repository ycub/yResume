<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menubar as UiMenubar } from '@ui-sdk/vue/menubar'
import { cn } from 'cn'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <UiMenubar aria-label="主菜单" :class="cn('flex items-center gap-0.5', props.class)">
    <slot />
  </UiMenubar>
</template>
