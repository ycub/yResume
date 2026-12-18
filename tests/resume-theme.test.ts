import { describe, expect, it } from 'vite-plus/test'
import {
  DEFAULT_HOVER_COLORS,
  DENSITY_PRESETS,
  RESUME_LAYOUTS,
  SECTION_HEADING_ALIGNS,
  SECTION_HEADING_STYLES,
  migrateSectionHeading,
  migrateStylePreset,
  normalizeEntryMetaPosition,
  normalizeHeaderStyle,
  normalizeHoverColors,
  normalizeLayout,
  normalizeSectionHeadingAlign,
  normalizeSectionHeadingFont,
  normalizeSectionHeadingStyle,
  resolveDocStyle,
  resolveTheme,
} from '../src/lib/resume-theme'

describe('整体密度预设', () => {
  for (const p of DENSITY_PRESETS) {
    it(`${p.label}的数值都在可选范围内，不会被回退`, () => {
      const r = resolveTheme({
        lineHeight: p.lineHeight,
        sectionSpacing: p.sectionSpacing,
        paragraphSpacing: p.paragraphSpacing,
      })
      expect({
        lineHeight: r.lineHeight,
        sectionSpacing: r.sectionSpacing,
        paragraphSpacing: r.paragraphSpacing,
      }).toEqual({
        lineHeight: p.lineHeight,
        sectionSpacing: p.sectionSpacing,
        paragraphSpacing: p.paragraphSpacing,
      })
    })
  }
})

describe('头部布局', () => {
  it('左中右三档合法，未知值回落到居中', () => {
    expect(normalizeHeaderStyle('left')).toBe('left')
    expect(normalizeHeaderStyle('center')).toBe('center')
    expect(normalizeHeaderStyle('right')).toBe('right')
    expect(normalizeHeaderStyle('nowhere')).toBe('center')
    expect(resolveTheme({ headerStyle: 'right' }).headerStyle).toBe('right')
  })

  it('照片位置独立于文字对齐，旧数据按原耦合关系推导', () => {
    expect(resolveTheme({ headerStyle: 'left' }).headerPhoto).toBe('left')
    expect(resolveTheme({ headerStyle: 'center' }).headerPhoto).toBe('top')
    expect(resolveTheme({ headerStyle: 'right' }).headerPhoto).toBe('right')

    const mixed = resolveTheme({ headerStyle: 'left', headerPhoto: 'right' })
    expect(mixed.headerStyle).toBe('left')
    expect(mixed.headerPhoto).toBe('right')

    expect(resolveTheme({ headerPhoto: 'nowhere' as any }).headerPhoto).toBe('top')
  })

  it('信息排列单行/双列，未知值回落到单行', () => {
    expect(resolveTheme({}).headerInfoLayout).toBe('inline')
    expect(resolveTheme({ headerInfoLayout: 'columns' }).headerInfoLayout).toBe('columns')
    expect(resolveTheme({ headerInfoLayout: 'grid' as any }).headerInfoLayout).toBe('inline')
  })

  it('头部三个维度都写进 CSS 变量', () => {
    const style = resolveDocStyle({
      headerStyle: 'right',
      headerPhoto: 'left',
      headerInfoLayout: 'columns',
    })
    expect(style['--doc-header-align']).toBe('right')
    expect(style['--doc-header-photo']).toBe('left')
    expect(style['--doc-info-layout']).toBe('columns')
  })
})

describe('版面与区块标题样式', () => {
  it('版式只有单栏/双栏，未知值回落到单栏', () => {
    expect(RESUME_LAYOUTS.map((l) => l.value)).toEqual(['single', 'columns'])
    expect(normalizeLayout('columns')).toBe('columns')
    expect(normalizeLayout('single')).toBe('single')
    expect(normalizeLayout('nowhere')).toBe('single')
    expect(resolveTheme({}).layout).toBe('single')
    expect(resolveTheme({ layout: 'columns' }).layout).toBe('columns')
  })

  it('区块标题样式、对齐、加粗、字体相互独立，各有默认值', () => {
    expect(SECTION_HEADING_STYLES.map((o) => o.value)).toEqual([
      'underline',
      'band',
      'bar',
      'plain',
    ])
    for (const o of SECTION_HEADING_STYLES) {
      expect(normalizeSectionHeadingStyle(o.value)).toBe(o.value)
    }
    expect(SECTION_HEADING_ALIGNS.map((o) => o.value)).toEqual(['left', 'center'])
    expect(normalizeSectionHeadingAlign('center')).toBe('center')
    expect(normalizeSectionHeadingAlign('nowhere')).toBe('left')
    expect(normalizeSectionHeadingFont('songti')).toBe('songti')
    expect(normalizeSectionHeadingFont('nowhere')).toBe('inherit')

    const r = resolveTheme({})
    expect(r.sectionHeadingStyle).toBe('underline')
    expect(r.sectionHeadingAlign).toBe('left')
    expect(r.sectionHeadingBold).toBe(true)
    expect(r.sectionHeadingFont).toBe('inherit')
    expect(r.sectionHeadingFontCss).toBe('inherit')

    const custom = resolveTheme({
      sectionHeadingStyle: 'band',
      sectionHeadingAlign: 'center',
      sectionHeadingBold: false,
      sectionHeadingFont: 'times',
    })
    expect(custom.sectionHeadingStyle).toBe('band')
    expect(custom.sectionHeadingAlign).toBe('center')
    expect(custom.sectionHeadingBold).toBe(false)
    expect(custom.sectionHeadingFont).toBe('times')
    expect(custom.sectionHeadingFontCss).toContain('Times New Roman')
  })

  it('旧模板拆成版面 + 标题装饰 + 对齐', () => {
    expect(migrateStylePreset('columns')).toEqual({ layout: 'columns' })
    expect(migrateStylePreset('band')).toEqual({ sectionHeadingStyle: 'band' })
    expect(migrateStylePreset('swiss')).toEqual({ sectionHeadingStyle: 'bar' })
    expect(migrateStylePreset('elegant')).toEqual({
      sectionHeadingStyle: 'underline',
      sectionHeadingAlign: 'center',
    })
    expect(migrateStylePreset('minimal')).toEqual({ sectionHeadingStyle: 'plain' })
    expect(migrateStylePreset('classic')).toEqual({})
    expect(migrateStylePreset('unknown')).toEqual({})
  })

  it('旧单一 sectionHeading 字符串拆成样式 + 对齐', () => {
    expect(migrateSectionHeading('band')).toEqual({ sectionHeadingStyle: 'band' })
    expect(migrateSectionHeading('center')).toEqual({
      sectionHeadingStyle: 'underline',
      sectionHeadingAlign: 'center',
    })
    expect(migrateSectionHeading('underline')).toEqual({ sectionHeadingStyle: 'underline' })
    expect(migrateSectionHeading('unknown')).toEqual({})
  })
})

describe('旧位置值迁移', () => {
  it('inline 迁移成中间位置，非法值返回 undefined', () => {
    expect(normalizeEntryMetaPosition('inline')).toBe('center')
    expect(normalizeEntryMetaPosition('center')).toBe('center')
    expect(normalizeEntryMetaPosition('right')).toBe('right')
    expect(normalizeEntryMetaPosition('below')).toBe('below')
    expect(normalizeEntryMetaPosition('nowhere')).toBeUndefined()
  })
})

describe('贡献图开关', () => {
  it('默认显示贡献图，显式关闭后才隐藏', () => {
    expect(resolveTheme({}).showContrib).toBe(true)
    expect(resolveTheme({ showContrib: false }).showContrib).toBe(false)
  })
})

describe('悬停高亮颜色', () => {
  it('默认使用简历内配置，非法颜色回退', () => {
    expect(resolveTheme({}).hoverColors).toEqual(DEFAULT_HOVER_COLORS)
    expect(normalizeHoverColors({ section: '#123456', block: 'not-a-color' })).toEqual({
      section: '#123456',
      block: DEFAULT_HOVER_COLORS.block,
    })
  })
})
