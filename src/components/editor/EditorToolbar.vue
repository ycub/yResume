<script setup lang="ts">
import {
  ChevronDown,
  ChevronLeft,
  Download,
  FileDown,
  FileText,
  ImageDown,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Redo2,
  Undo2,
} from '@lucide/vue'
import { ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { TooltipButton } from '@/components/ui/tooltip'
import type { ExportKind } from '~/lib/exporters'

const props = defineProps<{
  fileName: string
  rename: (next: string) => Promise<boolean>
  statusText: string
  statusTone: 'ok' | 'warn' | 'err'
  canUndo: boolean
  canRedo: boolean
  canRevert?: boolean
  exporting?: boolean
  leftCollapsed?: boolean
  rightCollapsed?: boolean
}>()
const emit = defineEmits<{
  (e: 'home'): void
  (e: 'undo'): void
  (e: 'redo'): void
  (e: 'revert'): void
  (e: 'export', kind: ExportKind): void
  (e: 'toggleLeft'): void
  (e: 'toggleRight'): void
}>()

const draft = ref(props.fileName)
const renaming = ref(false)
watch(
  () => props.fileName,
  (v) => {
    draft.value = v
  },
)

async function commitRename() {
  if (renaming.value) return
  const next = draft.value.trim()
  if (!next || next === props.fileName) {
    draft.value = props.fileName
    return
  }
  renaming.value = true
  try {
    const ok = await props.rename(next)
    if (!ok) draft.value = props.fileName
  } finally {
    renaming.value = false
  }
}

function cancelRename() {
  draft.value = props.fileName
  ;(document.activeElement as HTMLElement | null)?.blur()
}

function onEnterRename(e: KeyboardEvent) {
  // 输入法选词时的回车不能当提交
  if (e.isComposing) return
  e.preventDefault()
  commitRename()
}
</script>

<template>
  <header
    class="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#e3e5e8] bg-white px-2 py-2 sm:px-3"
  >
    <Button variant="ghost" size="sm" class="shrink-0" @click="emit('home')"
      ><ChevronLeft />主页</Button
    >
    <div class="hidden h-5 w-px shrink-0 bg-[#e3e5e8] sm:block" />

    <div class="flex min-w-0 flex-1 items-center gap-1.5 sm:min-w-48">
      <FileText class="size-4 shrink-0 text-[#9ca3af]" />
      <Input
        v-model="draft"
        class="h-8 min-w-0 flex-1 text-sm font-medium"
        title="简历文件名（也是导出文件名），回车保存"
        aria-label="简历文件名"
        @keydown.enter="onEnterRename"
        @keydown.esc.prevent="cancelRename"
        @blur="commitRename"
      />
    </div>

    <span
      class="hidden w-28 shrink-0 truncate text-right text-xs tabular-nums sm:block"
      :class="
        statusTone === 'err'
          ? 'text-destructive'
          : statusTone === 'warn'
            ? 'text-amber-600'
            : 'text-[#6b7280]'
      "
      :title="statusText"
      >{{ statusText }}</span
    >

    <div class="hidden h-5 w-px shrink-0 bg-[#e3e5e8] sm:block" />
    <div class="hidden shrink-0 items-center gap-1 sm:flex">
      <TooltipButton label="撤销" :disabled="!canUndo" @click="emit('undo')"
        ><Undo2
      /></TooltipButton>
      <TooltipButton label="重做" :disabled="!canRedo" @click="emit('redo')"
        ><Redo2
      /></TooltipButton>
      <TooltipButton label="还原" :disabled="!canRevert" @click="emit('revert')"
        ><RotateCcw
      /></TooltipButton>
    </div>

    <div class="ml-auto flex shrink-0 items-center gap-1">
      <Menu>
        <MenuTrigger variant="ghost" size="icon-sm" aria-label="更多编辑操作">
          <MoreHorizontal />
        </MenuTrigger>
        <MenuContent align="end" class="w-48">
          <MenuItem value="undo" :disabled="!canUndo" @select="emit('undo')">
            <Undo2 />撤销
          </MenuItem>
          <MenuItem value="redo" :disabled="!canRedo" @select="emit('redo')">
            <Redo2 />重做
          </MenuItem>
          <MenuItem value="revert" :disabled="!canRevert" @select="emit('revert')">
            <RotateCcw />还原
          </MenuItem>
          <MenuSeparator />
          <MenuItem value="toggle-left" @select="emit('toggleLeft')">
            <PanelLeftOpen v-if="leftCollapsed" />
            <PanelLeftClose v-else />切换左栏
          </MenuItem>
          <MenuItem value="toggle-right" @select="emit('toggleRight')">
            <PanelRightOpen v-if="rightCollapsed" />
            <PanelRightClose v-else />切换右栏
          </MenuItem>
        </MenuContent>
      </Menu>
      <div class="hidden items-center gap-1 xl:flex">
        <TooltipButton :label="leftCollapsed ? '显示左栏' : '隐藏左栏'" @click="emit('toggleLeft')">
          <PanelLeftOpen v-if="leftCollapsed" />
          <PanelLeftClose v-else />
        </TooltipButton>
        <TooltipButton
          :label="rightCollapsed ? '显示右栏' : '隐藏右栏'"
          @click="emit('toggleRight')"
        >
          <PanelRightOpen v-if="rightCollapsed" />
          <PanelRightClose v-else />
        </TooltipButton>
      </div>
      <Menu>
        <MenuTrigger variant="default" size="sm" :disabled="exporting"
          ><Download />{{ exporting ? '导出中…' : '导出' }}<ChevronDown class="size-3.5 opacity-70"
        /></MenuTrigger>
        <MenuContent align="end" class="w-52">
          <MenuItem :disabled="exporting" @select="emit('export', 'pdf')">
            <FileDown />导出 PDF
          </MenuItem>
          <MenuItem :disabled="exporting" @select="emit('export', 'png')">
            <ImageDown />PNG 长图
          </MenuItem>
        </MenuContent>
      </Menu>
    </div>
  </header>
</template>
