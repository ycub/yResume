<script setup lang="ts">
import { Collapsible as UiCollapsible } from '@ui-sdk/vue/collapsible'

// 纯透传：default-open / open / class / @update:open 全部原样交给 ui-sdk
defineOptions({ inheritAttrs: false })
</script>

<template>
  <UiCollapsible v-bind="$attrs">
    <slot />
  </UiCollapsible>
</template>
