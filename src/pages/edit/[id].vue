<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from '~/lib/toast'
import { t } from '~/lib/i18n'
import { normalizeResume, emptyResume, sectionTitle, githubHandleOf } from '~/lib/resume-model'
import {
  exportBaseName,
  exportResumePdf,
  exportResumePng,
  openExport,
  revealExportDirectory,
  type ExportKind,
} from '~/lib/exporters'
import type { ResumeHoverColors } from '~/lib/resume-theme'
import { getResume, renameResume, resumeFileNameError } from '~/lib/resume-repo'
import { clearSuppressedSaves, suppressSaves } from '~/lib/save-suppression'
import { onMcpDataChange, type McpDataChange } from '~/lib/mcp-data-sync'
import { isTauriRuntime } from '~/lib/storage'
import { useResumeTabs } from '~/composables/useResumeTabs'
import { fetchContributions, type ContribResult } from '~/lib/contrib'
import { preloadInfoIcons } from '~/components/resume/parts/info-icons'
import { useResumeEditor } from '~/composables/useResumeEditor'
import { flushActiveAutosave, useAutosave } from '~/composables/useAutosave'
import EditorToolbar from '~/components/editor/EditorToolbar.vue'
import EditorLayout from '~/components/editor/EditorLayout.vue'

const route = useRoute()
const router = useRouter()
const resumeId = ref(String(route.params.id || ''))
const loaded = await getResume(resumeId.value)
if (!loaded) await router.replace('/')

const data = ref(normalizeResume(loaded ?? emptyResume()))
const entrySnapshot = ref(JSON.stringify(data.value))
const editor = useResumeEditor(data)
const autosave = useAutosave({ id: () => resumeId.value, data })
const { openTab, renameTab } = useResumeTabs()
if (loaded) openTab(resumeId.value)
const active = ref<string>('basics')
const focusedBlock = ref<string | null>(null)
const focusNonce = ref(0)

const PANELS_KEY = 'yresume:panels-v1'
function readCollapsedPanels(): { left: boolean; right: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(PANELS_KEY) || '{}')
    return { left: v.left === true, right: v.right === true }
  } catch {
    return { left: false, right: false }
  }
}
const collapsed = ref(readCollapsedPanels())
function togglePanel(side: 'left' | 'right') {
  collapsed.value[side] = !collapsed.value[side]
  try {
    localStorage.setItem(PANELS_KEY, JSON.stringify(collapsed.value))
  } catch {}
}
// 选中的区块被删除/导入后不存在时，回退到基本信息，避免右栏停在“幽灵区块”上
watchEffect(() => {
  const id = active.value
  if (id === 'basics') return
  const exists = data.value.sections.some((s) => s.id === id)
  if (!exists) {
    active.value = 'basics'
    focusedBlock.value = null
  }
})

async function goHome() {
  try {
    await flushActiveAutosave()
  } catch (e: any) {
    toast.error(e?.message || t('保存失败，请重试后再离开'))
    return
  }
  await router.push('/')
}

function selectBlock(id: string, blockId?: string) {
  active.value = id
  focusedBlock.value = blockId ?? null
  focusNonce.value++
}

function setHoverColors(value: ResumeHoverColors) {
  editor.setTheme({ hoverColors: value })
}

const activeTitle = computed(() =>
  active.value === 'basics' ? t('基本信息') : sectionTitle(data.value, active.value),
)
const contrib = ref<ContribResult | null>(null)
const layoutRef = ref<InstanceType<typeof EditorLayout> | null>(null)

async function onOpenExportDir() {
  try {
    await revealExportDirectory()
  } catch (e) {
    toast.error(e instanceof Error ? e.message : t('打开导出目录失败'))
  }
}

function onCompositionEnd() {
  autosave.setComposing(false)
  autosave.touch()
}

function onComposing(value: boolean) {
  if (value) autosave.setComposing(true)
  else onCompositionEnd()
}

watch(
  () => githubHandleOf(data.value),
  async (u) => {
    contrib.value = u ? await fetchContributions(u) : null
  },
  { immediate: true },
)

const statusTone = computed(() =>
  autosave.status.value === 'error'
    ? 'err'
    : autosave.status.value === 'dirty' || autosave.status.value === 'saving'
      ? 'warn'
      : 'ok',
)

const exporting = ref(false)

async function onExport(kind: ExportKind) {
  const base = exportBaseName(resumeId.value)
  const node = layoutRef.value?.getExportNode()
  if (!node) {
    toast.error(t('预览未就绪，请稍后重试'))
    return
  }
  exporting.value = true
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  try {
    await preloadInfoIcons(data.value.infos)
    const result =
      kind === 'pdf'
        ? await exportResumePdf(node, `${base}.pdf`)
        : await exportResumePng(node, `${base}.png`)
    toast.success(t('已导出 {name}', { name: result.name }), {
      action: {
        label: t('打开文件'),
        onAction: async () => {
          try {
            await openExport(result)
          } catch (cause) {
            toast.error(cause instanceof Error ? cause.message : t('打开文件失败'))
          }
        },
      },
    })
  } catch (e) {
    console.error('导出失败', e)
    toast.error(kind === 'pdf' ? t('PDF 导出失败，请重试') : t('图片导出失败，请重试'))
  } finally {
    exporting.value = false
  }
}

function canRevert() {
  return JSON.stringify(data.value) !== entrySnapshot.value
}
function revert() {
  if (!canRevert()) return
  if (!window.confirm(t('丢弃本次打开编辑器后的全部修改？'))) return
  data.value = JSON.parse(entrySnapshot.value)
  editor.reset()
}

let unlistenMcp: (() => void) | null = null
let unmounted = false

async function leaveDeletedResume(): Promise<void> {
  autosave.discardPending()
  toast.info(t('该简历已被删除'))
  await router.replace('/')
}

async function reloadFromDisk(): Promise<void> {
  try {
    const latest = await getResume(resumeId.value)
    if (!latest) {
      await leaveDeletedResume()
      return
    }
    const next = normalizeResume(latest)
    entrySnapshot.value = JSON.stringify(next)
    editor.reset()
    focusedBlock.value = null
    await autosave.adoptExternal(next)
  } catch (cause) {
    toast.error(cause instanceof Error ? cause.message : t('重新加载失败'))
  }
}

async function onExternalDataChange(change: McpDataChange): Promise<void> {
  if (change.kind !== 'resume' || change.id !== resumeId.value) return
  if (change.action === 'delete') {
    await leaveDeletedResume()
    return
  }
  if (change.action !== 'update') return
  const clean = autosave.status.value === 'idle' || autosave.status.value === 'saved'
  if (!clean) {
    toast.warning(t('该简历已被外部修改，重新加载会丢弃未保存的修改'), {
      action: { label: t('重新加载'), onAction: () => void reloadFromDisk() },
    })
    return
  }
  await reloadFromDisk()
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

function hasOpenDialog(): boolean {
  return Boolean(
    document.querySelector('[aria-modal="true"], dialog[open], [popover]:popover-open'),
  )
}

function onKeydown(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || isEditableTarget(e.target) || hasOpenDialog()) return
  const k = e.key.toLowerCase()
  if (k === 's') {
    e.preventDefault()
    void autosave.saveNow().catch((cause: unknown) => {
      toast.error(cause instanceof Error ? cause.message : t('保存失败'))
    })
    return
  }
  if (k === 'z' || k === 'y') {
    e.preventDefault()
    if (k === 'y' || e.shiftKey) editor.redo()
    else editor.undo()
  }
}
onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  if (!isTauriRuntime()) return
  void onMcpDataChange((change) => {
    void onExternalDataChange(change)
  }).then((off) => {
    if (unmounted) off()
    else unlistenMcp = off
  })
})
onBeforeUnmount(() => {
  unmounted = true
  unlistenMcp?.()
  unlistenMcp = null
  document.removeEventListener('keydown', onKeydown)
})

watchEffect(() => {
  document.title = 'yResume'
})

async function renameTo(next: string): Promise<boolean> {
  const target = next.trim()
  if (!target || target === resumeId.value) return false
  const invalid = resumeFileNameError(target)
  if (invalid) {
    toast.error(invalid)
    return false
  }
  try {
    await autosave.saveNow()
    await flushActiveAutosave()
    const oldId = resumeId.value
    suppressSaves([oldId])
    let finalId = ''
    try {
      finalId = await renameResume(oldId, target)
    } finally {
      clearSuppressedSaves([oldId])
    }
    renameTab(oldId, finalId)
    resumeId.value = finalId
    await router.replace(`/edit/${encodeURIComponent(finalId)}`)
    toast.success(t('已重命名为「{name}」', { name: finalId }))
    return true
  } catch (e: any) {
    toast.error(e?.message || t('重命名失败'))
    return false
  }
}
</script>

<template>
  <div
    :id="`resume-panel-${encodeURIComponent(resumeId)}`"
    role="tabpanel"
    :aria-labelledby="`resume-tab-${encodeURIComponent(resumeId)}`"
    class="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-[#f4f5f7]"
  >
    <EditorToolbar
      :file-name="resumeId"
      :rename="renameTo"
      :status-text="autosave.statusText.value"
      :status-tone="statusTone"
      :can-undo="editor.canUndo.value"
      :can-redo="editor.canRedo.value"
      :can-revert="canRevert()"
      :exporting="exporting"
      :left-collapsed="collapsed.left"
      :right-collapsed="collapsed.right"
      @home="goHome"
      @undo="editor.undo()"
      @redo="editor.redo()"
      @revert="revert()"
      @export="onExport"
      @open-export-dir="onOpenExportDir"
      @toggle-left="togglePanel('left')"
      @toggle-right="togglePanel('right')"
    />

    <EditorLayout
      ref="layoutRef"
      :data="data"
      :editor="editor"
      :active="active"
      :title="activeTitle"
      :focused-block="focusedBlock"
      :focus-nonce="focusNonce"
      :contrib="contrib"
      :left-collapsed="collapsed.left"
      :right-collapsed="collapsed.right"
      @select="selectBlock"
      @composing="onComposing"
      @hover-colors="setHoverColors"
      @toggle-left="togglePanel('left')"
      @toggle-right="togglePanel('right')"
    />
  </div>
</template>
