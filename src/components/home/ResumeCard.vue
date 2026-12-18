<script setup lang="ts">
import { Check, Copy, Pencil, Star, Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { t } from '~/lib/i18n'
import type { ResumeMeta } from '~/lib/resume-repo'

withDefaults(
  defineProps<{
    memo: ResumeMeta
    formatRelative: (ms: number) => string
    selectable?: boolean
    selected?: boolean
    master?: boolean
  }>(),
  { selectable: false, selected: false, master: false },
)

const emit = defineEmits<{
  (e: 'open'): void
  (e: 'rename'): void
  (e: 'copy'): void
  (e: 'delete'): void
  (e: 'toggle'): void
  (e: 'master'): void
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
      size="icon-sm"
      class="shrink-0 pointer-coarse:size-11"
      :aria-label="
        selected ? t('取消选择 {name}', { name: memo.id }) : t('选择 {name}', { name: memo.id })
      "
      :title="
        selected ? t('取消选择 {name}', { name: memo.id }) : t('选择 {name}', { name: memo.id })
      "
      @click="emit('toggle')"
    >
      <Check v-if="selected" class="size-3.5" />
    </Button>

    <Button
      variant="ghost"
      class="h-auto min-w-0 flex-1 justify-start whitespace-normal px-1 py-1 text-left hover:bg-transparent"
      :aria-label="t('打开 {name}', { name: memo.id })"
      @click="emit('open')"
    >
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2 class="break-words text-base font-semibold leading-snug text-[#172033]">
            {{ memo.id }}
          </h2>
          <span
            v-if="master"
            class="shrink-0 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium leading-none text-amber-700"
            >{{ t('主简历') }}</span
          >
        </div>
        <p v-if="memo.role" class="mt-0.5 break-words text-sm text-[#475569]">{{ memo.role }}</p>
        <span class="mt-0.5 block text-sm text-[#475569] sm:hidden">
          {{ formatRelative(memo.mtime) }}
        </span>
      </div>
    </Button>

    <span
      class="hidden shrink-0 text-sm text-[#475569] sm:inline"
      :title="t('更新于 {time}', { time: formatRelative(memo.mtime) })"
    >
      {{ formatRelative(memo.mtime) }}
    </span>

    <div
      v-if="!selectable"
      class="flex basis-full shrink-0 items-center justify-end gap-1 sm:basis-auto sm:justify-start"
    >
      <Button
        variant="ghost"
        size="icon-sm"
        :class="master ? 'text-amber-500 hover:text-amber-600' : 'text-[#475569]'"
        :aria-label="
          master
            ? t('取消主简历 {name}', { name: memo.id })
            : t('设为主简历 {name}', { name: memo.id })
        "
        :title="
          master
            ? t('取消主简历 {name}', { name: memo.id })
            : t('设为主简历 {name}', { name: memo.id })
        "
        @click="emit('master')"
      >
        <Star :class="master ? 'fill-current' : ''" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        class="text-[#475569] hover:bg-[#eef1f6] hover:text-[#172033]"
        :aria-label="t('重命名 {name}', { name: memo.id })"
        :title="t('重命名 {name}', { name: memo.id })"
        @click="emit('rename')"
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        class="text-[#475569] hover:bg-[#eef1f6] hover:text-[#172033]"
        :aria-label="t('复制 {name}', { name: memo.id })"
        :title="t('复制 {name}', { name: memo.id })"
        @click="emit('copy')"
      >
        <Copy />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        class="text-[#475569] hover:bg-[#fdf2f2] hover:text-destructive"
        :aria-label="t('删除 {name}', { name: memo.id })"
        :title="t('删除 {name}', { name: memo.id })"
        :data-agent-confirm="t('删除这份简历')"
        @click="emit('delete')"
      >
        <Trash2 />
      </Button>
    </div>
  </div>
</template>
