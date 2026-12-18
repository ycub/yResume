import { type Ref } from 'vue'
import {
  createBlock,
  createSection,
  sectionOf,
  SECTION_TEMPLATES,
  sectionTitleTaken,
  uniqueSectionTitle,
  type BlockKind,
  type InfoPreset,
  type ResumeData,
  type SectionColumn,
} from '../lib/resume-model'
import { useUndo } from './useUndo'
import { t } from '../lib/i18n'

export function useResumeEditor(data: Ref<ResumeData>) {
  const undo = useUndo(data)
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
    const next = value.trim() || t('自定义区块')
    if (section.title === next) return
    // 标题是逐字编辑，按 id 合并成一步撤销
    undo.snapshot(`title:${id}`, 1000)
    section.title = next
  }

  /** 标题是否与其它区块重复；用于输入框提示，不阻止逐字编辑 */
  function isSectionTitleTaken(id: string, value: string): boolean {
    const next = value.trim()
    return !!next && sectionTitleTaken(data.value.sections, next, id)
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

  /**
   * 模板只在这里展开成普通容器，之后不再保留模板身份。
   * 同一份简历里模板区块唯一：已存在同名区块时返回 null；空白区块可多份，按序号区分。
   */
  function addSection(templateId?: string): string | null {
    const section = createSection(templateId)
    if (templateId) {
      const template = SECTION_TEMPLATES.find((x) => x.id === templateId)
      const taken = (title: string) => sectionTitleTaken(data.value.sections, title)
      if (taken(section.title) || (template && taken(template.title))) return null
    }
    if (!templateId) section.title = uniqueSectionTitle(data.value.sections, section.title)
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
          ? { label: t(preset.label), value: '', kind: preset.kind, icon: preset.icon }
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
    isSectionTitleTaken,
    setSectionColumn,
    reorderSections,
    addSection,
    removeSection,
    addBlock,
    removeBlock,
    moveBlock,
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
