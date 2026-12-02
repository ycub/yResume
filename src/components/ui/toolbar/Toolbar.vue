<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toolbar as UiToolbar } from '@ui-sdk/vue/toolbar'
import { cn } from 'cn'

// 键盘漫游与 role="toolbar" 来自 @ui-sdk/vue 的 Toolbar；这里只给外观
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <UiToolbar data-slot="toolbar" :class="cn('flex items-center', props.class)">
    <slot />
  </UiToolbar>
</template>
