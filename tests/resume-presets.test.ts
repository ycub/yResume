import { describe, expect, it } from 'vite-plus/test'
import {
  DEFAULT_SECTION_IDS,
  blockHasContent,
  infoLinkTarget,
  sectionHasContent,
  visibleSections,
  type ResumeData,
  type SectionBlock,
} from '../src/lib/resume-model'
import { RESUME_PRESETS, presetById, presetResume } from '../src/lib/resume-presets'

const allBlocks = (d: ResumeData): SectionBlock[] => d.sections.flatMap((s) => s.blocks)

describe('新建简历的内容模板', () => {
  it('每套模板都能生成结构完整的简历', () => {
    for (const preset of RESUME_PRESETS) {
      const data = preset.build()
      // 不写死姓名，避免用户忘了改
      expect(data.name).toBe('')
      const ids = data.sections.map((s) => s.id)
      for (const id of DEFAULT_SECTION_IDS) expect(ids).toContain(id)
      expect(new Set(ids).size).toBe(ids.length)
      expect(data.sections.every((s) => Array.isArray(s.blocks))).toBe(true)
    }
  })

  it('空白模板确实不含任何内容', () => {
    const data = presetResume('blank')
    expect(allBlocks(data).some(blockHasContent)).toBe(false)
    expect(data.infos).toHaveLength(0)
    expect(data.summary).toBe('')
    expect(visibleSections(data).map((s) => s.id)).toEqual(DEFAULT_SECTION_IDS)
  })

  it('有内容的模板都带可展示的区块与信息', () => {
    for (const id of ['campus', 'engineer', 'product']) {
      const data = presetResume(id)
      expect(data.role).not.toBe('')
      expect(data.summary).not.toBe('')
      expect(data.infos.length).toBeGreaterThan(0)
      expect(allBlocks(data).filter((b) => b.kind === 'entry').length).toBeGreaterThan(0)
      expect(data.sections.filter(sectionHasContent).length).toBeGreaterThanOrEqual(3)
    }
  })

  it('三个位置都是自由文本，示例项目只在右侧写角色', () => {
    for (const id of ['campus', 'engineer', 'product']) {
      const data = presetResume(id)
      for (const b of allBlocks(data)) {
        if (b.kind === 'text') continue
        expect(typeof b.metaCenter).toBe('string')
        expect(typeof b.metaRight).toBe('string')
        expect(typeof b.metaBelow).toBe('string')
        expect(b).not.toHaveProperty('subtitle')
        expect(b).not.toHaveProperty('period')
        const projects = (data.sections.find((s) => s.id === 'projects')?.blocks ?? []).filter(
          (b) => b.kind === 'entry',
        )
        for (const p of projects) {
          expect(p.metaCenter).toBe('')
          expect(p.metaBelow).toBe('')
        }
      }
    }
  })

  it('链接型信息都能解析出可点击目标', () => {
    for (const preset of RESUME_PRESETS) {
      for (const item of preset.build().infos) {
        if (item.kind !== 'link') continue
        expect(infoLinkTarget(item)).not.toBe('')
      }
    }
  })

  it('未知模板 id 回退到空白简历', () => {
    expect(presetById('nope').id).toBe('blank')
    expect(allBlocks(presetResume('nope')).some(blockHasContent)).toBe(false)
  })
})
