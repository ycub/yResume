<script setup lang="ts">
import { Check, Copy, Pencil, Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import type { ResumeMeta } from '~/lib/resume-repo'

withDefaults(
  defineProps<{
    memo: ResumeMeta
    formatRelative: (ms: number) => string
    selectable?: boolean
    selected?: boolean
  }>(),
  { selectable: false, selected: false },
)

const emit = defineEmits<{
  (e: 'open'): void
  (e: 'rename'): void
  (e: 'copy'): void
  (e: 'delete'): void
  (e: 'toggle'): void
}>()
</script>

<template>
  <div
    role="listitem"
    class="group flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-[#d8dee8] bg-white px-3 py-2.5 shadow-xs transition-[box-shadow,border-color] duration-150 hover:border-[#b9c2cf] hover:shadow-sm focus-within:border-[#9fb4e8] motion-reduce:transition-none sm:flex-nowrap"
    :class="selectable && selected ? 'border-[#2457d6] ring-1 ring-[#2457d6]/20' : ''"
  >
    <Button
      v-if="selectable"
      :variant="selected ? 'default' : 'outline'"
      size="icon-xs"
      class="shrink-0"
      :aria-label="selected ? `取消选择 ${memo.id}` : `选择 ${memo.id}`"
      @click="emit('toggle')"
    >
      <Check v-if="selected" class="size-3.5" />
    </Button>

    <Button
      variant="ghost"
      class="h-auto min-w-0 flex-1 justify-start whitespace-normal px-1 py-1 text-left hover:bg-transparent"
      :aria-label="`打开 ${memo.id}`"
      @click="emit('open')"
    >
      <div class="min-w-0">
        <h2 class="break-words text-base font-semibold leading-snug text-[#172033]">
          {{ memo.id }}
        </h2>
        <p v-if="memo.role" class="mt-0.5 break-words text-sm text-[#475569]">{{ memo.role }}</p>
        <span class="mt-0.5 block text-sm text-[#475569] sm:hidden">
          {{ formatRelative(memo.mtime) }}
        </span>
      </div>
    </Button>

    <span
      class="hidden shrink-0 text-sm text-[#475569] sm:inline"
      :title="`更新于 ${formatRelative(memo.mtime)}`"
    >
      {{ formatRelative(memo.mtime) }}
    </span>

    <span v-if="selectable" class="shrink-0 text-sm text-[#475569]">{{
      selected ? '已选择' : '未选择'
    }}</span>
    <div
      v-else
      class="flex basis-full shrink-0 items-center justify-end gap-1 sm:basis-auto sm:justify-start"
    >
      <Button
        variant="ghost"
        size="icon-sm"
        class="text-[#475569] hover:bg-[#eef1f6] hover:text-[#172033]"
        :aria-label="`重命名 ${memo.id}`"
        :title="`重命名 ${memo.id}`"
        @click="emit('rename')"
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        class="text-[#475569] hover:bg-[#eef1f6] hover:text-[#172033]"
        :aria-label="`复制 ${memo.id}`"
        :title="`复制 ${memo.id}`"
        @click="emit('copy')"
      >
        <Copy />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        class="text-[#475569] hover:bg-[#fdf2f2] hover:text-destructive"
        :aria-label="`删除 ${memo.id}`"
        :title="`删除 ${memo.id}`"
        data-agent-confirm="删除这份简历"
        @click="emit('delete')"
      >
        <Trash2 />
      </Button>
    </div>
  </div>
</template>
