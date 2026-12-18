import { t } from './i18n'

export type ResumeFontFamily =
  | 'system'
  | 'pingfang'
  | 'yahei'
  | 'songti'
  | 'noto-sans'
  | 'noto-serif'
  | 'arial'
  | 'times'

/** 条目内容可放置的位置：中间、右侧、标题下方 */
export type EntryMetaPosition = 'center' | 'right' | 'below'

/** 旧数据用 inline 表示「与标题同行的中间位置」 */
export function normalizeEntryMetaPosition(value: unknown): EntryMetaPosition | undefined {
  if (value === 'center' || value === 'right' || value === 'below') return value
  return value === 'inline' ? 'center' : undefined
}

/** 头部文字对齐：与照片位置相互独立 */
export type ResumeHeaderStyle = 'center' | 'left' | 'right'

export function normalizeHeaderStyle(value: unknown): ResumeHeaderStyle {
  return value === 'left' || value === 'right' ? value : 'center'
}

/** 头部照片位置：左 / 上 / 右，与文字对齐互不影响 */
export type ResumeHeaderPhoto = 'left' | 'top' | 'right'

/** label 用 getter 在读取时翻译，切换语言后渲染即可更新 */
export const HEADER_PHOTOS = [
  {
    value: 'left',
    get label() {
      return t('左')
    },
  },
  {
    value: 'top',
    get label() {
      return t('上')
    },
  },
  {
    value: 'right',
    get label() {
      return t('右')
    },
  },
] as const

/** 旧数据只有 headerStyle：按原来的耦合关系推导照片位置 */
export function normalizeHeaderPhoto(
  value: unknown,
  fallback: ResumeHeaderPhoto,
): ResumeHeaderPhoto {
  return value === 'left' || value === 'top' || value === 'right' ? value : fallback
}

/** 头部信息排列：单行流式，或双列网格 */
export type HeaderInfoLayout = 'inline' | 'columns'

export const HEADER_INFO_LAYOUTS = [
  {
    value: 'inline',
    get label() {
      return t('单行')
    },
  },
  {
    value: 'columns',
    get label() {
      return t('双列')
    },
  },
] as const

export function normalizeHeaderInfoLayout(value: unknown): HeaderInfoLayout {
  return value === 'columns' ? 'columns' : 'inline'
}

/** 版面结构：单栏自上而下，或左右两栏 */
export type ResumeLayout = 'single' | 'columns'

export const RESUME_LAYOUTS = [
  {
    value: 'single',
    get label() {
      return t('单栏')
    },
  },
  {
    value: 'columns',
    get label() {
      return t('双栏')
    },
  },
] as const

export function normalizeLayout(value: unknown): ResumeLayout {
  return value === 'columns' ? 'columns' : 'single'
}

/** 区块标题样式：只决定装饰（下划线/色块/竖线/无装饰），与对齐、字重、字体相互独立 */
export type SectionHeadingStyle = 'underline' | 'band' | 'bar' | 'plain'

export const SECTION_HEADING_STYLES = [
  {
    value: 'underline',
    get label() {
      return t('下划线')
    },
  },
  {
    value: 'band',
    get label() {
      return t('色块')
    },
  },
  {
    value: 'bar',
    get label() {
      return t('竖线')
    },
  },
  {
    value: 'plain',
    get label() {
      return t('无装饰')
    },
  },
] as const

export function normalizeSectionHeadingStyle(value: unknown): SectionHeadingStyle {
  return SECTION_HEADING_STYLES.some((o) => o.value === value)
    ? (value as SectionHeadingStyle)
    : 'underline'
}

/** 区块标题对齐 */
export type SectionHeadingAlign = 'left' | 'center'

export const SECTION_HEADING_ALIGNS = [
  {
    value: 'left',
    get label() {
      return t('左对齐')
    },
  },
  {
    value: 'center',
    get label() {
      return t('居中')
    },
  },
] as const

export function normalizeSectionHeadingAlign(value: unknown): SectionHeadingAlign {
  return value === 'center' ? 'center' : 'left'
}

/** 区块标题字体：跟随正文，或单独指定 */
export type SectionHeadingFont = 'inherit' | ResumeFontFamily

export function normalizeSectionHeadingFont(value: unknown): SectionHeadingFont {
  if (value === 'inherit') return 'inherit'
  return FONT_FAMILY_OPTIONS.some((o) => o.value === value)
    ? (value as ResumeFontFamily)
    : 'inherit'
}

/** 旧版「模板」拆成版面 + 标题装饰 + 标题对齐 */
export function migrateStylePreset(preset: unknown): {
  layout?: ResumeLayout
  sectionHeadingStyle?: SectionHeadingStyle
  sectionHeadingAlign?: SectionHeadingAlign
} {
  switch (preset) {
    case 'columns':
      return { layout: 'columns' }
    case 'band':
    case 'creative':
      return { sectionHeadingStyle: 'band' }
    case 'swiss':
      return { sectionHeadingStyle: 'bar' }
    case 'elegant':
      return { sectionHeadingStyle: 'underline', sectionHeadingAlign: 'center' }
    case 'minimal':
    case 'editorial':
      return { sectionHeadingStyle: 'plain' }
    default:
      return {}
  }
}

/** 旧版单一 sectionHeading 字符串拆成样式 + 对齐 */
export function migrateSectionHeading(value: unknown): {
  sectionHeadingStyle?: SectionHeadingStyle
  sectionHeadingAlign?: SectionHeadingAlign
} {
  switch (value) {
    case 'band':
      return { sectionHeadingStyle: 'band' }
    case 'bar':
      return { sectionHeadingStyle: 'bar' }
    case 'plain':
      return { sectionHeadingStyle: 'plain' }
    case 'center':
      return { sectionHeadingStyle: 'underline', sectionHeadingAlign: 'center' }
    case 'underline':
      return { sectionHeadingStyle: 'underline' }
    default:
      return {}
  }
}

export interface ResumeHoverColors {
  section: string
  block: string
}

export const DEFAULT_HOVER_COLORS: ResumeHoverColors = {
  section: '#9ca3af',
  block: '#93c5fd',
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

export function normalizeHoverColors(raw: unknown): ResumeHoverColors {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    section: isHexColor(value.section) ? value.section : DEFAULT_HOVER_COLORS.section,
    block: isHexColor(value.block) ? value.block : DEFAULT_HOVER_COLORS.block,
  }
}

export type ResumeTheme = {
  accent?: string
  fontScale?: 'compact' | 'normal' | 'comfortable'
  fontFamily?: ResumeFontFamily
  fontSize?: number
  lineHeight?: number
  pageMargin?: number
  sectionSpacing?: number
  paragraphSpacing?: number
  /** 头部文字对齐；旧数据 minimal 版式迁移成 left */
  headerStyle?: ResumeHeaderStyle
  /** 头部照片位置；未设置时按 headerStyle 推导，保持旧观感 */
  headerPhoto?: ResumeHeaderPhoto
  /** 头部信息排列：单行 / 双列 */
  headerInfoLayout?: HeaderInfoLayout
  /** 版面结构：单栏 / 双栏 */
  layout?: ResumeLayout
  /** 区块标题装饰样式 */
  sectionHeadingStyle?: SectionHeadingStyle
  /** 区块标题对齐 */
  sectionHeadingAlign?: SectionHeadingAlign
  /** 区块标题加粗 */
  sectionHeadingBold?: boolean
  /** 区块标题字体 */
  sectionHeadingFont?: SectionHeadingFont
  showInfoLabels?: boolean
  showInfoIcons?: boolean
  /** 填了 GitHub 用户名时是否在简历中渲染贡献图 */
  showContrib?: boolean
  /** 编辑器悬停高亮颜色，随简历保存 */
  hoverColors?: ResumeHoverColors
}

export const FONT_FAMILY_OPTIONS: { value: ResumeFontFamily; label: string; css: string }[] = [
  {
    value: 'system',
    get label() {
      return t('系统默认')
    },
    css: `-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif`,
  },
  {
    value: 'pingfang',
    get label() {
      return t('苹方')
    },
    css: `'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif`,
  },
  {
    value: 'yahei',
    get label() {
      return t('微软雅黑')
    },
    css: `'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif`,
  },
  {
    value: 'songti',
    get label() {
      return t('宋体')
    },
    css: `SimSun, STSong, 'Songti SC', serif`,
  },
  {
    value: 'noto-sans',
    get label() {
      return t('思源黑体')
    },
    css: `'Noto Sans SC', 'Source Han Sans SC', sans-serif`,
  },
  {
    value: 'noto-serif',
    get label() {
      return t('思源宋体')
    },
    css: `'Noto Serif SC', 'Source Han Serif SC', serif`,
  },
  {
    value: 'arial',
    get label() {
      return t('Arial')
    },
    css: `Arial, Helvetica, sans-serif`,
  },
  {
    value: 'times',
    get label() {
      return t('Times New Roman')
    },
    css: `'Times New Roman', Times, serif`,
  },
]

/** 区块标题字体可选项：默认跟随正文，其余与正文字体一致 */
export const SECTION_HEADING_FONTS: { value: SectionHeadingFont; label: string; css: string }[] = [
  {
    value: 'inherit',
    get label() {
      return t('跟随正文')
    },
    css: '',
  },
  ...FONT_FAMILY_OPTIONS,
]

export const FONT_SIZE_OPTIONS = [12, 13, 14, 15, 16, 17, 18] as const
export const LINE_HEIGHT_MIN = 1.3
export const LINE_HEIGHT_MAX = 2.2
export const LINE_HEIGHT_STEP = 0.05
export const PAGE_MARGIN_OPTIONS = [12, 14, 16, 18, 20, 24, 28, 32] as const
export const SECTION_SPACING_OPTIONS = [16, 20, 24, 27, 32, 36, 40] as const
export const PARAGRAPH_SPACING_OPTIONS = [4, 6, 7, 8, 10, 12, 14] as const
export const ACCENT_PRESETS = [
  '#1f2937',
  '#2563eb',
  '#0891b2',
  '#0f766e',
  '#16a34a',
  '#b45309',
  '#ea580c',
  '#dc2626',
  '#be185d',
  '#7c3aed',
]

/** 整体密度 = 行高 + 区块距 + 段落距 的一键组合，取值必须都在上面的可选项里 */
export const DENSITY_PRESETS = [
  {
    key: 'compact',
    get label() {
      return t('紧凑')
    },
    lineHeight: 1.65,
    sectionSpacing: 20,
    paragraphSpacing: 6,
  },
  {
    key: 'normal',
    get label() {
      return t('标准')
    },
    lineHeight: 1.8,
    sectionSpacing: 27,
    paragraphSpacing: 7,
  },
  {
    key: 'airy',
    get label() {
      return t('宽松')
    },
    lineHeight: 1.95,
    sectionSpacing: 36,
    paragraphSpacing: 10,
  },
] as const

export type DensityPreset = (typeof DENSITY_PRESETS)[number]

const CSS_PX_PER_MM = 96 / 25.4

export function mmToPx(mm: number): number {
  return Math.round(mm * CSS_PX_PER_MM)
}

function inOptions(value: unknown, options: readonly number[], fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  return options.includes(Math.round(n)) ? Math.round(n) : fallback
}

function clampRatio(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  const clamped = Math.min(Math.max(n, LINE_HEIGHT_MIN), LINE_HEIGHT_MAX)
  return Number(clamped.toFixed(2))
}

export function normalizeFontFamily(value: unknown): ResumeFontFamily {
  return FONT_FAMILY_OPTIONS.some((o) => o.value === value) ? (value as ResumeFontFamily) : 'system'
}

/** 兼容旧数据的 fontScale：没有显式 fontSize 时按 紧凑/标准/舒适 折算基准字号 */
function fontSizeFromScale(scale: unknown): number {
  if (scale === 'compact') return 12
  if (scale === 'comfortable') return 14
  return 13
}

export interface ResolvedTheme {
  accent: string
  fontFamily: ResumeFontFamily
  fontFamilyCss: string
  fontSize: number
  lineHeight: number
  pageMargin: number
  pageMarginPx: number
  sectionSpacing: number
  paragraphSpacing: number
  headerStyle: ResumeHeaderStyle
  headerPhoto: ResumeHeaderPhoto
  headerInfoLayout: HeaderInfoLayout
  layout: ResumeLayout
  sectionHeadingStyle: SectionHeadingStyle
  sectionHeadingAlign: SectionHeadingAlign
  sectionHeadingBold: boolean
  sectionHeadingFont: SectionHeadingFont
  sectionHeadingFontCss: string
  showInfoLabels: boolean
  showInfoIcons: boolean
  showContrib: boolean
  hoverColors: ResumeHoverColors
}

export function resolveTheme(theme: ResumeTheme | undefined): ResolvedTheme {
  const t = theme || {}
  const fontFamily = normalizeFontFamily(t.fontFamily)
  const fontFamilyCss = FONT_FAMILY_OPTIONS.find((o) => o.value === fontFamily)!.css
  const fontSize = inOptions(t.fontSize, FONT_SIZE_OPTIONS, fontSizeFromScale(t.fontScale))
  const lineHeight = clampRatio(t.lineHeight, 1.8)
  const pageMargin = inOptions(t.pageMargin, PAGE_MARGIN_OPTIONS, 16)
  const sectionSpacing = inOptions(t.sectionSpacing, SECTION_SPACING_OPTIONS, 27)
  const paragraphSpacing = inOptions(t.paragraphSpacing, PARAGRAPH_SPACING_OPTIONS, 7)
  const headerStyle = normalizeHeaderStyle(t.headerStyle)
  const headerPhoto = normalizeHeaderPhoto(
    t.headerPhoto,
    headerStyle === 'left' ? 'left' : headerStyle === 'right' ? 'right' : 'top',
  )
  const headerInfoLayout = normalizeHeaderInfoLayout(t.headerInfoLayout)
  const showInfoLabels = t.showInfoLabels !== false
  const showInfoIcons = t.showInfoIcons !== false
  const showContrib = t.showContrib !== false
  const sectionHeadingFont = normalizeSectionHeadingFont(t.sectionHeadingFont)
  const sectionHeadingFontCss =
    sectionHeadingFont === 'inherit'
      ? 'inherit'
      : FONT_FAMILY_OPTIONS.find((o) => o.value === sectionHeadingFont)!.css
  const accent =
    typeof t.accent === 'string' && /^#[0-9a-f]{6}$/i.test(t.accent) ? t.accent : '#1f2937'
  return {
    accent,
    fontFamily,
    fontFamilyCss,
    fontSize,
    lineHeight,
    pageMargin,
    pageMarginPx: mmToPx(pageMargin),
    sectionSpacing,
    paragraphSpacing,
    headerStyle,
    headerPhoto,
    headerInfoLayout,
    layout: normalizeLayout(t.layout),
    sectionHeadingStyle: normalizeSectionHeadingStyle(t.sectionHeadingStyle),
    sectionHeadingAlign: normalizeSectionHeadingAlign(t.sectionHeadingAlign),
    sectionHeadingBold: t.sectionHeadingBold !== false,
    sectionHeadingFont,
    sectionHeadingFontCss,
    showInfoLabels,
    showInfoIcons,
    showContrib,
    hoverColors: normalizeHoverColors(t.hoverColors),
  }
}

/** 供预览 / 模板根节点直接绑定的 CSS 变量；resume-document.css 全部读这些变量 */
export function resolveDocStyle(theme: ResumeTheme | undefined): Record<string, string> {
  const r = resolveTheme(theme)
  return {
    '--doc-accent': r.accent,
    '--doc-font-family': r.fontFamilyCss,
    '--doc-font-size': `${r.fontSize}px`,
    '--doc-line-height': String(r.lineHeight),
    '--doc-section-gap': `${r.sectionSpacing}px`,
    '--doc-para-gap': `${r.paragraphSpacing}px`,
    '--doc-header-align': r.headerStyle,
    '--doc-header-photo': r.headerPhoto,
    '--doc-info-layout': r.headerInfoLayout,
    '--doc-heading-font': r.sectionHeadingFontCss,
    '--doc-heading-weight': r.sectionHeadingBold ? '700' : '400',
    '--doc-heading-align': r.sectionHeadingAlign,
  }
}
