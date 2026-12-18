<script setup lang="ts">
import {
  ChevronDown,
  ChevronLeft,
  Download,
  FileDown,
  FileText,
  FolderOpen,
  ImageDown,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Redo2,
  Undo2,
} from '@lucide/vue'
import { ref, watch } from 'vue'
import { Input } from '@/components/ui/input'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { TooltipButton } from '@/components/ui/tooltip'
import { t } from '~/lib/i18n'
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
  (e: 'openExportDir'): void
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
    <TooltipButton
      :label="t('返回主页')"
      variant="outline"
      size="icon-sm"
      class="pointer-coarse:size-11"
      @click="emit('home')"
      ><ChevronLeft
    /></TooltipButton>
    <div class="hidden h-5 w-px shrink-0 bg-[#e3e5e8] sm:block" />

    <div class="flex min-w-0 flex-1 items-center gap-1.5 sm:min-w-48">
      <FileText class="size-4 shrink-0 text-[#9ca3af]" />
      <Input
        v-model="draft"
        class="h-8 min-w-0 flex-1 text-sm font-medium"
        :title="t('简历文件名（也是导出文件名），回车保存')"
        :aria-label="t('简历文件名')"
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
    <div class="flex shrink-0 items-center gap-1">
      <TooltipButton :label="t('撤销')" :disabled="!canUndo" @click="emit('undo')"
        ><Undo2
      /></TooltipButton>
      <TooltipButton :label="t('重做')" :disabled="!canRedo" @click="emit('redo')"
        ><Redo2
      /></TooltipButton>
      <TooltipButton :label="t('还原')" :disabled="!canRevert" @click="emit('revert')"
        ><RotateCcw
      /></TooltipButton>
    </div>

    <div class="ml-auto flex shrink-0 items-center gap-1">
      <div class="flex items-center gap-1">
        <TooltipButton
          class="hidden md:inline-flex"
          :label="leftCollapsed ? t('显示左栏') : t('隐藏左栏')"
          @click="emit('toggleLeft')"
        >
          <PanelLeftOpen v-if="leftCollapsed" />
          <PanelLeftClose v-else />
        </TooltipButton>
        <TooltipButton
          class="hidden xl:inline-flex"
          :label="rightCollapsed ? t('显示右栏') : t('隐藏右栏')"
          @click="emit('toggleRight')"
        >
          <PanelRightOpen v-if="rightCollapsed" />
          <PanelRightClose v-else />
        </TooltipButton>
      </div>
      <div class="h-5 w-px shrink-0 bg-[#e3e5e8]" />
      <Menu>
        <MenuTrigger variant="default" size="sm" :disabled="exporting"
          ><Download />{{ exporting ? t('导出中…') : t('导出')
          }}<ChevronDown class="size-3.5 opacity-70"
        /></MenuTrigger>
        <MenuContent align="end" class="w-52">
          <MenuItem :disabled="exporting" @select="emit('export', 'pdf')">
            <FileDown />{{ t('导出 PDF') }}
          </MenuItem>
          <MenuItem :disabled="exporting" @select="emit('export', 'png')">
            <ImageDown />{{ t('PNG 长图') }}
          </MenuItem>
          <MenuSeparator />
          <MenuItem @select="emit('openExportDir')">
            <FolderOpen />{{ t('打开导出目录') }}
          </MenuItem>
        </MenuContent>
      </Menu>
    </div>
  </header>
</template>
