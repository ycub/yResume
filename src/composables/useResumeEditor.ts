import { type Ref } from 'vue'
import {
  createBlock,
  createSection,
  sectionOf,
  type BlockKind,
  type InfoPreset,
  type ResumeData,
  type ResumeSection,
  type SectionBlock,
  type SectionColumn,
} from '../lib/resume-model'
import { freshBlock, freshSection, useResumeClipboard } from '../lib/resume-clipboard'
import { useUndo } from './useUndo'

export function useResumeEditor(data: Ref<ResumeData>, options?: { name?: () => string }) {
  const undo = useUndo(data)
  const { clipboard, copyBlock: putBlock, copySection: putSection } = useResumeClipboard()
  const sourceName = () => options?.name?.() ?? ''
  const structural = (mutate: () => void) => {
    undo.snapshot()
    mutate()
  }

  function toggleSection(id: string, enabled: boolean) {
    const section = sectionOf(data.value, id)
    if (!section || section.hidden === !enabled) return
    structural(() => {
      section.hidden = !enabled
    })
  }

  function setSectionTitle(id: string, value: string) {
    const section = sectionOf(data.value, id)
    if (!section) return
    const next = value.trim() || '自定义区块'
    if (section.title === next) return
    // 标题是逐字编辑，按 id 合并成一步撤销
    undo.snapshot(`title:${id}`, 1000)
    section.title = next
  }

  function setSectionColumn(id: string, column: SectionColumn) {
    const section = sectionOf(data.value, id)
    if (!section || section.column === column) return
    structural(() => {
      section.column = column
    })
  }

  function reorderSections(next: string[]) {
    const sections = data.value.sections
    if (next.join() === sections.map((s) => s.id).join()) return
    const byId = new Map(sections.map((s) => [s.id, s]))
    const ordered = next.map((id) => byId.get(id)).filter((s): s is NonNullable<typeof s> => !!s)
    if (ordered.length !== sections.length) return
    structural(() => {
      data.value.sections = ordered
    })
  }

  /** 模板只在这里展开成普通容器，之后不再保留模板身份 */
  function addSection(templateId?: string): string {
    const section = createSection(templateId)
    let title = section.title
    let n = 2
    while (data.value.sections.some((s) => s.title === title)) title = `${section.title} ${n++}`
    section.title = title
    structural(() => {
      data.value.sections.push(section)
    })
    return section.id
  }

  function removeSection(id: string) {
    if (!sectionOf(data.value, id)) return
    structural(() => {
      data.value.sections = data.value.sections.filter((s) => s.id !== id)
    })
  }

  function addBlock(sectionId: string, kind: BlockKind) {
    const section = sectionOf(data.value, sectionId)
    if (!section) return
    structural(() => {
      section.blocks.push(createBlock(kind))
    })
  }

  function removeBlock(sectionId: string, blockId: string) {
    const section = sectionOf(data.value, sectionId)
    if (!section?.blocks.some((b) => b.id === blockId)) return
    structural(() => {
      section.blocks = section.blocks.filter((b) => b.id !== blockId)
    })
  }

  function moveBlock(sectionId: string, from: number, to: number) {
    const blocks = sectionOf(data.value, sectionId)?.blocks
    if (!blocks || from === to || to < 0 || to >= blocks.length) return
    structural(() => {
      const [x] = blocks.splice(from, 1)
      blocks.splice(to, 0, x)
    })
  }

  function copyBlock(sectionId: string, blockId: string): boolean {
    const block = sectionOf(data.value, sectionId)?.blocks.find((b) => b.id === blockId)
    if (!block) return false
    putBlock(block, sourceName())
    return true
  }

  function copySection(sectionId: string): boolean {
    const section = sectionOf(data.value, sectionId)
    if (!section) return false
    putSection(section, sourceName())
    return true
  }

  function pasteBlock(sectionId: string): string | null {
    const section = sectionOf(data.value, sectionId)
    const entry = clipboard.value
    if (!section || entry?.kind !== 'block') return null
    const block = freshBlock(entry.payload as SectionBlock)
    structural(() => {
      section.blocks.push(block)
    })
    return block.id
  }

  function pasteSection(): string | null {
    const entry = clipboard.value
    if (entry?.kind !== 'section') return null
    const section = freshSection(entry.payload as ResumeSection)
    let title = section.title
    let n = 2
    while (data.value.sections.some((s) => s.title === title)) title = `${section.title} ${n++}`
    section.title = title
    structural(() => {
      data.value.sections.push(section)
    })
    return section.id
  }

  function setTextLines(sectionId: string, blockId: string, lines: string[]) {
    const block = sectionOf(data.value, sectionId)?.blocks.find((b) => b.id === blockId)
    if (!block || block.lines.join('\n') === lines.join('\n')) return
    undo.snapshot(`text:${blockId}`, 600)
    block.lines = lines
  }

  function addLine(sectionId: string, blockId: string) {
    const block = sectionOf(data.value, sectionId)?.blocks.find((b) => b.id === blockId)
    if (!block) return
    structural(() => {
      block.lines.push('')
    })
  }

  function removeLine(sectionId: string, blockId: string, index: number) {
    const block = sectionOf(data.value, sectionId)?.blocks.find((b) => b.id === blockId)
    if (!block || index < 0 || index >= block.lines.length) return
    structural(() => {
      block.lines.splice(index, 1)
    })
  }

  function moveInfo(from: number, to: number) {
    const infos = data.value.infos
    if (from === to || to < 0 || to >= infos.length) return
    structural(() => {
      const [x] = infos.splice(from, 1)
      infos.splice(to, 0, x)
    })
  }
  function removeInfo(index: number) {
    if (index < 0 || index >= data.value.infos.length) return
    structural(() => {
      data.value.infos.splice(index, 1)
    })
  }
  function addInfo(preset?: InfoPreset) {
    structural(() => {
      data.value.infos.push(
        preset
          ? { label: preset.label, value: '', kind: preset.kind, icon: preset.icon }
          : { label: '', value: '', kind: 'text' },
      )
    })
  }
  function setPhoto(value: string) {
    if (data.value.photo === value) return
    structural(() => {
      data.value.photo = value
    })
  }
  function setTheme(patch: Partial<ResumeData['theme']>) {
    if (Object.entries(patch).every(([k, v]) => (data.value.theme as any)[k] === v)) return
    // 滑杆 / 连续切换合并成一步撤销
    undo.snapshot('theme', 1000)
    data.value.theme = { ...data.value.theme, ...patch }
  }

  return {
    ...undo,
    toggleSection,
    setSectionTitle,
    setSectionColumn,
    reorderSections,
    addSection,
    removeSection,
    addBlock,
    removeBlock,
    moveBlock,
    copyBlock,
    copySection,
    pasteBlock,
    pasteSection,
    setTextLines,
    addLine,
    removeLine,
    moveInfo,
    removeInfo,
    addInfo,
    setPhoto,
    setTheme,
  }
}
