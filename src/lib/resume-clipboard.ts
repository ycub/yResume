import { ref } from 'vue'
import { BLOCK_KIND_LABELS, newId, type ResumeSection, type SectionBlock } from './resume-model'

export type ClipboardKind = 'block' | 'section'

/** 跨简历复制的最后一次内容；只保留一份，新的复制会覆盖 */
export interface ResumeClipboardEntry {
  kind: ClipboardKind
  /** 块类型名或区块标题，用于粘贴菜单提示 */
  label: string
  /** 来源简历 id，可能为空 */
  source: string
  payload: SectionBlock | ResumeSection
  copiedAt: number
}

const STORAGE_KEY = 'yresume:clipboard:v1'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function isBlock(value: unknown): value is SectionBlock {
  if (!value || typeof value !== 'object') return false
  const block = value as Record<string, unknown>
  if (!Array.isArray(block.lines)) return false
  if (block.kind === 'text') return true
  if (block.kind !== 'entry' && block.kind !== 'project') return false
  return (
    typeof block.unit === 'string' &&
    typeof block.metaCenter === 'string' &&
    typeof block.metaRight === 'string' &&
    typeof block.metaBelow === 'string'
  )
}

function isSection(value: unknown): value is ResumeSection {
  if (!value || typeof value !== 'object') return false
  const section = value as Record<string, unknown>
  return (
    typeof section.title === 'string' &&
    Array.isArray(section.blocks) &&
    section.blocks.every(isBlock)
  )
}

function readStored(): ResumeClipboardEntry | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<ResumeClipboardEntry>
    if (value.kind === 'block' && isBlock(value.payload)) {
      return value as ResumeClipboardEntry
    }
    if (value.kind === 'section' && isSection(value.payload)) {
      return value as ResumeClipboardEntry
    }
  } catch {}
  return null
}

const clipboard = ref<ResumeClipboardEntry | null>(readStored())

function persist() {
  try {
    if (clipboard.value) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clipboard.value))
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
  } catch {}
}

/** 粘贴时复制一份并换新 id，避免与原简历里的块冲突 */
export function freshBlock(block: SectionBlock): SectionBlock {
  return { ...clone(block), id: newId('blk') }
}

export function freshSection(section: ResumeSection): ResumeSection {
  const copy = clone(section)
  return { ...copy, id: newId('sec'), blocks: copy.blocks.map(freshBlock) }
}

export function useResumeClipboard() {
  function copyBlock(block: SectionBlock, source = '') {
    clipboard.value = {
      kind: 'block',
      label: BLOCK_KIND_LABELS[block.kind],
      source,
      payload: clone(block),
      copiedAt: Date.now(),
    }
    persist()
  }

  function copySection(section: ResumeSection, source = '') {
    clipboard.value = {
      kind: 'section',
      label: section.title || '自定义区块',
      source,
      payload: clone(section),
      copiedAt: Date.now(),
    }
    persist()
  }

  function clear() {
    clipboard.value = null
    persist()
  }

  return { clipboard, copyBlock, copySection, clear }
}
