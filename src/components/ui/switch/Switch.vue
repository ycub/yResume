<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Switch as UiSwitch, SwitchThumb } from '@ui-sdk/vue/switch'
import { cn } from 'cn'

// modelValue 缺省保持 undefined，否则会被归一成受控的 false
const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    disabled?: boolean
    class?: HTMLAttributes['class']
  }>(),
  { modelValue: undefined },
)

const emit = defineEmits<{
  (e: 'update:modelValue', payload: boolean): void
}>()
</script>

<template>
  <UiSwitch
    data-slot="switch"
    :checked="modelValue"
    :disabled="disabled"
    :class="
      cn(
        'peer inline-flex h-[1.15rem] w-8 shrink-0 items-center rounded-full border border-transparent shadow-xs transition-all outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 data-[checked]:bg-primary data-[unchecked]:bg-input',
        props.class,
      )
    "
    @checked-change="(checked: boolean) => emit('update:modelValue', checked)"
  >
    <SwitchThumb
      data-slot="switch-thumb"
      class="bg-background pointer-events-none block size-4 rounded-full ring-0 transition-transform data-[checked]:translate-x-[14px] data-[unchecked]:translate-x-0"
    >
      <slot name="thumb" />
    </SwitchThumb>
  </UiSwitch>
</template>
