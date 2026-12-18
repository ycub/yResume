import { describe, expect, it } from 'vite-plus/test'
import { ref } from 'vue'
import { useUndo } from '../src/composables/useUndo'
import { useResumeEditor } from '../src/composables/useResumeEditor'
import { normalizeResume, sectionOf, type ResumeData } from '../src/lib/resume-model'

const sectionOfData = (d: ResumeData, id: string) => d.sections.find((s) => s.id === id)!

describe('useUndo', () => {
  it('快照后可撤销', () => {
    const data = ref<any>({ a: 1 })
    const undo = useUndo(data)
    undo.snapshot()
    data.value.a = 2
    expect(undo.canUndo.value).toBe(true)
    undo.undo()
    expect(data.value.a).toBe(1)
  })

  it('撤销后可重做，新的快照清空重做历史', () => {
    const data = ref<any>({ a: 1 })
    const undo = useUndo(data)
    undo.snapshot()
    data.value.a = 2
    undo.undo()
    expect(data.value.a).toBe(1)
    expect(undo.canRedo.value).toBe(true)
    undo.redo()
    expect(data.value.a).toBe(2)
    expect(undo.canUndo.value).toBe(true)
    expect(undo.canRedo.value).toBe(false)
    undo.snapshot()
    expect(undo.canRedo.value).toBe(false)
  })

  it('连续撤销后逐步重做，可继续撤销回去', () => {
    const data = ref<any>({ a: 0 })
    const undo = useUndo(data)
    undo.snapshot()
    data.value.a = 1
    undo.snapshot()
    data.value.a = 2
    undo.undo()
    undo.undo()
    expect(data.value.a).toBe(0)
    undo.redo()
    expect(data.value.a).toBe(1)
    undo.redo()
    expect(data.value.a).toBe(2)
    undo.undo()
    expect(data.value.a).toBe(1)
  })

  it('reset 同时清空撤销与重做历史', () => {
    const data = ref<any>({ a: 1 })
    const undo = useUndo(data)
    undo.snapshot()
    data.value.a = 2
    undo.undo()
    expect(undo.canUndo.value).toBe(false)
    expect(undo.canRedo.value).toBe(true)
    undo.reset()
    expect(undo.canRedo.value).toBe(false)
  })
})

describe('useResumeEditor', () => {
  it('toggleSection 写容器的 hidden', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const ed = useResumeEditor(data)
    ed.toggleSection('skills', false)
    expect(sectionOf(data.value, 'skills')!.hidden).toBe(true)
    ed.toggleSection('skills', true)
    expect(sectionOf(data.value, 'skills')!.hidden).toBe(false)
  })

  it('addSection 把模板展开成普通容器，可删除且可撤销', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const ed = useResumeEditor(data)
    const id = ed.addSection('certificates')!
    const s = sectionOf(data.value, id)!
    expect(s.title).toBe('技能证书')
    expect(s.blocks.map((b) => b.kind)).toEqual(['text'])
    expect(s).not.toHaveProperty('templateId')
    ed.removeSection(id)
    expect(sectionOf(data.value, id)).toBeUndefined()
    ed.undo()
    expect(sectionOf(data.value, id)).toBeDefined()
  })

  it('同名模板不能重复添加，空白区块可多份并自动编号', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const ed = useResumeEditor(data)
    expect(ed.addSection('campus')).toBeTruthy()
    expect(ed.addSection('campus')).toBeNull()
    expect(data.value.sections.filter((s) => s.title === '在校经历')).toHaveLength(1)

    const blank1 = ed.addSection()!
    const blank2 = ed.addSection()!
    expect(sectionOf(data.value, blank1)!.title).toBe('自定义区块')
    expect(sectionOf(data.value, blank2)!.title).toBe('自定义区块 2')
  })

  it('addBlock / moveBlock / removeBlock 在同一容器里混排', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const ed = useResumeEditor(data)
    const id = ed.addSection()!
    ed.addBlock(id, 'entry')
    ed.addBlock(id, 'entry')
    ed.addBlock(id, 'text')
    expect(sectionOfData(data.value, id).blocks.map((b) => b.kind)).toEqual([
      'entry',
      'entry',
      'text',
    ])
    ed.moveBlock(id, 2, 0)
    expect(sectionOfData(data.value, id).blocks.map((b) => b.kind)).toEqual([
      'text',
      'entry',
      'entry',
    ])
    const blockId = sectionOfData(data.value, id).blocks[1].id
    ed.removeBlock(id, blockId)
    expect(sectionOfData(data.value, id).blocks.map((b) => b.kind)).toEqual(['text', 'entry'])
  })

  it('文本块与条目正文的行可增删', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const ed = useResumeEditor(data)
    const id = ed.addSection()!
    ed.addBlock(id, 'text')
    const textId = sectionOfData(data.value, id).blocks[0].id
    ed.addLine(id, textId)
    expect((sectionOfData(data.value, id).blocks[0] as any).lines).toEqual(['', ''])
    ed.removeLine(id, textId, 0)
    expect((sectionOfData(data.value, id).blocks[0] as any).lines).toEqual([''])

    ed.addBlock(id, 'entry')
    const entryId = sectionOfData(data.value, id).blocks[1].id
    ed.addLine(id, entryId)
    expect((sectionOfData(data.value, id).blocks[1] as any).lines).toEqual([''])
    ed.removeLine(id, entryId, 0)
    expect((sectionOfData(data.value, id).blocks[1] as any).lines).toEqual([])
  })

  it('reorderSections 按传入 id 顺序重排', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const ed = useResumeEditor(data)
    const ids = data.value.sections.map((s) => s.id)
    ed.reorderSections([ids[1], ids[0], ...ids.slice(2)])
    expect(data.value.sections[0].id).toBe(ids[1])
  })
})
