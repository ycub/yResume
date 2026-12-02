<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertDialogClose } from '@ui-sdk/vue/alert-dialog'
import { cn } from 'cn'
import { buttonVariants } from '@/components/ui/button'

const props = defineProps<{
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <AlertDialogClose
    :disabled="props.disabled"
    :class="cn(buttonVariants({ variant: 'outline' }), 'mt-2 sm:mt-0', props.class)"
  >
    <slot />
  </AlertDialogClose>
</template>
