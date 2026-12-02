<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Field as UiField } from '@ui-sdk/vue/field'
import { cn } from 'cn'
import type { FieldVariants } from '.'
import { fieldVariants } from '.'

// invalid 缺省必须是 undefined：false 会强制关掉浏览器校验
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    orientation?: FieldVariants['orientation']
    name?: string
    disabled?: boolean
    invalid?: boolean
  }>(),
  { invalid: undefined },
)
</script>

<template>
  <UiField
    data-slot="field"
    :data-orientation="orientation"
    :name="name"
    :disabled="disabled"
    :invalid="invalid"
    :class="cn(fieldVariants({ orientation }), props.class)"
  >
    <slot />
  </UiField>
</template>
