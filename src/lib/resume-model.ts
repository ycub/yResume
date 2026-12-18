import {
  DEFAULT_HOVER_COLORS,
  migrateSectionHeading,
  migrateStylePreset,
  normalizeEntryMetaPosition,
  normalizeHoverColors,
  normalizeLayout,
  normalizeSectionHeadingAlign,
  normalizeSectionHeadingFont,
  normalizeSectionHeadingStyle,
  type EntryMetaPosition,
  type ResumeTheme,
} from './resume-theme'
import { t as uiText } from './i18n'

export type SectionId = 'skills' | 'education' | 'honors' | 'experience' | 'projects'
export type BlockKind = 'text' | 'entry' | 'project'
/** 双栏布局下区块落在左栏还是右栏 */
export type SectionColumn = 'left' | 'right'

export interface FieldDef {
  key: string
  label: string
  type: 'text' | 'textarea'
  placeholder?: string
  hint?: string
}

/** 文本块：若干行，每行渲染成一个圆点条目 */
export interface TextBlock {
  id: string
  kind: 'text'
  lines: string[]
}

/** 条目类块共用的内容：标题 + 三个固定位置 + 与文本块同一套 Markdown 正文 */
export interface EntryLikeBlock {
  unit: string
  metaCenter: string
  metaRight: string
  metaBelow: string
  lines: string[]
}

/** 条目块：标题 + 三个固定位置的内容 + 与文本块同一套 Markdown 正文 */
export interface EntryBlock extends EntryLikeBlock {
  id: string
  kind: 'entry'
}

/** 项目块：与条目块同构，编辑时按项目语义提示字段 */
export interface ProjectBlock extends EntryLikeBlock {
  id: string
  kind: 'project'
}

export type SectionBlock = TextBlock | EntryBlock | ProjectBlock

/** 区块只是容器：标题、显隐、分栏归属；内容全在 blocks 里，可自由混排 */
export interface ResumeSection {
  id: string
  title: string
  blocks: SectionBlock[]
  hidden: boolean
  /** 双栏布局下归属的栏；不写等同右栏 */
  column?: SectionColumn
}

/** 区块在双栏布局里的栏位，未指定时归右栏 */
export function sectionColumn(section: ResumeSection): SectionColumn {
  return section.column === 'left' ? 'left' : 'right'
}

/** 常用区块模板：插入时展开成一组默认块，之后与普通区块没有区别 */
export interface SectionTemplate {
  id: string
  label: string
  title: string
  blocks: BlockKind[]
}

/** 新建简历自带的五个区块 */
export const DEFAULT_SECTION_TEMPLATES: SectionTemplate[] = [
  { id: 'skills', label: '专业技能', title: '专业技能', blocks: ['text'] },
  {
    id: 'education',
    label: '教育经历',
    title: '教育经历',
    blocks: ['entry'],
  },
  { id: 'honors', label: '荣誉奖项', title: '荣誉奖项', blocks: ['text'] },
  {
    id: 'experience',
    label: '工作经历',
    title: '工作经历',
    blocks: ['entry'],
  },
  { id: 'projects', label: '项目经历', title: '项目经历', blocks: ['project'] },
]

/** 常用区块：都是默认搭配，插入后可继续增删任意类型的块 */
export const EXTRA_SECTION_TEMPLATES: SectionTemplate[] = [
  { id: 'internship', label: '实习经历', title: '实习经历', blocks: ['entry'] },
  { id: 'campus', label: '在校经历', title: '在校经历', blocks: ['entry'] },
  { id: 'certificates', label: '技能证书', title: '技能证书', blocks: ['text'] },
  { id: 'self-review', label: '自我评价', title: '自我评价', blocks: ['text'] },
  { id: 'advantages', label: '个人优势', title: '个人优势', blocks: ['text'] },
  { id: 'training', label: '培训经历', title: '培训经历', blocks: ['entry'] },
]

export const SECTION_TEMPLATES: SectionTemplate[] = [
  ...DEFAULT_SECTION_TEMPLATES,
  ...EXTRA_SECTION_TEMPLATES,
]

/**
 * 「添加区块」面板可选的全部常用区块。
 * 默认区块也在其中：删掉教育经历、荣誉奖项后仍可从这里重新添加。
 */
const TEMPLATE_BY_ID = new Map(SECTION_TEMPLATES.map((t) => [t.id, t]))
export const ADDABLE_SECTION_TEMPLATES: SectionTemplate[] = [
  'education',
  'skills',
  'internship',
  'projects',
  'honors',
  'campus',
  'certificates',
  'self-review',
  'experience',
  'advantages',
  'training',
].map((id) => TEMPLATE_BY_ID.get(id)!)

export const DEFAULT_SECTION_IDS: SectionId[] = DEFAULT_SECTION_TEMPLATES.map(
  (t) => t.id as SectionId,
)

export const ENTRY_FIELDS: FieldDef[] = [
  { key: 'unit', label: '单位/学校', type: 'text', placeholder: '单位/学校（如 XX 科技有限公司）' },
  {
    key: 'metaCenter',
    label: '中间内容',
    type: 'text',
    placeholder: '显示在标题中间',
  },
  {
    key: 'metaRight',
    label: '右侧内容',
    type: 'text',
    placeholder: '显示在标题右侧',
  },
  {
    key: 'metaBelow',
    label: '下方内容',
    type: 'text',
    placeholder: '显示在标题下方',
  },
]

/** 项目块沿用条目块的四个位置，只把标题本身换成项目语义；中间/右侧/下方只描述位置 */
export const PROJECT_FIELDS: FieldDef[] = [
  { key: 'unit', label: '项目名称', type: 'text', placeholder: '项目名称（如 XX 简历生成器）' },
  {
    key: 'metaCenter',
    label: '中间内容',
    type: 'text',
    placeholder: '显示在标题中间',
  },
  {
    key: 'metaRight',
    label: '右侧内容',
    type: 'text',
    placeholder: '显示在标题右侧',
  },
  {
    key: 'metaBelow',
    label: '下方内容',
    type: 'text',
    placeholder: '显示在标题下方',
  },
]

export const BLOCK_KIND_LABELS: Record<BlockKind, string> = {
  text: '文本块',
  entry: '条目块',
  project: '项目块',
}

export type InfoKind = 'text' | 'link'

/** 常用信息预设：点击即按合适的形式与图标添加到头部 */
export interface InfoPreset {
  label: string
  kind: InfoKind
  icon: InfoIconKey
}

export const INFO_PRESETS: InfoPreset[] = [
  { label: '电话', kind: 'link', icon: 'lucide:phone' },
  { label: '邮箱', kind: 'link', icon: 'lucide:mail' },
  { label: '微信', kind: 'text', icon: 'simple-icons:wechat' },
  { label: 'QQ', kind: 'text', icon: 'simple-icons:qq' },
  { label: '城市', kind: 'text', icon: 'lucide:map-pin' },
  { label: '籍贯', kind: 'text', icon: 'lucide:map-pin' },
  { label: '求职状态', kind: 'text', icon: 'lucide:briefcase' },
  { label: '求职类型', kind: 'text', icon: 'lucide:briefcase' },
  { label: '工作年限', kind: 'text', icon: 'lucide:clock-3' },
  { label: '年龄', kind: 'text', icon: 'lucide:calendar-days' },
  { label: '出生年月', kind: 'text', icon: 'lucide:calendar-days' },
  { label: '性别', kind: 'text', icon: 'lucide:user' },
  { label: '政治面貌', kind: 'text', icon: 'lucide:flag' },
  { label: '期望城市', kind: 'text', icon: 'lucide:map-pin' },
  { label: '期望薪资', kind: 'text', icon: 'lucide:wallet' },
  { label: '到岗时间', kind: 'text', icon: 'lucide:clock-3' },
  { label: 'GitHub', kind: 'link', icon: 'simple-icons:github' },
  { label: '掘金', kind: 'link', icon: 'simple-icons:juejin' },
  { label: 'CSDN', kind: 'link', icon: 'simple-icons:csdn' },
  { label: '知乎', kind: 'link', icon: 'simple-icons:zhihu' },
  { label: '博客', kind: 'link', icon: 'lucide:globe' },
]

/**
 * 常用信息的固定形式：城市等纯文本项永远是文本，电话/邮箱/GitHub 等永远是链接。
 * 命中的条目在编辑器里不再显示文本/链接切换，避免形式与名称不匹配的无效组合。
 */
export const INFO_KINDS: Record<string, InfoKind> = Object.fromEntries(
  INFO_PRESETS.map((p) => [p.label, p.kind]),
)

/** 条目名称命中常用信息时返回固定形式，否则 undefined（自定义信息可自由切换） */
export function fixedKindOf(label: string): InfoKind | undefined {
  const key = (label || '').trim()
  if (!key) return undefined
  if (INFO_KINDS[key]) return INFO_KINDS[key]
  const preset = INFO_PRESETS.find((p) => uiText(p.label) === key)
  return preset?.kind
}

/** Iconify 图标名，形如 `lucide:phone` / `simple-icons:github` */
export type InfoIconKey = string & {}

const ICONIFY_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/

export function normalizeInfoIcon(raw: unknown): InfoIconKey | undefined {
  if (typeof raw !== 'string') return undefined
  return ICONIFY_NAME.test(raw) ? (raw as InfoIconKey) : undefined
}

/** 头部的一条信息：状态、联系方式等统一用同一种结构，不再分组 */
export interface InfoItem {
  /** 名称（如「电话」），受 showInfoLabels 总开关控制是否显示 */
  label: string
  /** 简历上显示的文本；链接形式下按内容自动识别链接目标 */
  value: string
  /** 文本形式 / 链接形式（链接形式在 PDF 中保留可点击的 a[href]） */
  kind: InfoKind
  /** 手动指定的图标；不写则不显示图标 */
  icon?: InfoIconKey
}

export interface ResumeData {
  name: string
  /** 头部照片：压缩后的图片 data URL */
  photo: string
  role: string
  siteUrl: string
  infos: InfoItem[]
  githubUser: string
  summary: string
  /** 顺序即数组顺序；内置与自定义区块结构完全相同 */
  sections: ResumeSection[]
  theme: ResumeTheme
}

let idCounter = 0
export function newId(prefix = 'id'): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`
}

export function createBlock(kind: BlockKind, id = newId('blk')): SectionBlock {
  if (kind === 'text') return { id, kind, lines: [''] }
  if (kind === 'project') {
    return { id, kind, unit: '', metaCenter: '', metaRight: '', metaBelow: '', lines: [] }
  }
  return {
    id,
    kind: 'entry',
    unit: '',
    metaCenter: '',
    metaRight: '',
    metaBelow: '',
    lines: [],
  }
}

const LIST_MARKER = /^([\t ]*)([-*+]|\d+[.)])\s+/
export interface MarkdownLine {
  list: boolean
  ordered: boolean
  start: number
  indent: number
  text: string
}
export interface MarkdownListItem extends Omit<MarkdownLine, 'list'> {
  i: number
  children: MarkdownListItem[]
}
export function splitTextLines(text: string): string[] {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
}
/** 编辑中的文本按行拆分但不裁行尾空格：输入「- 」这类列表标记时，尾随空格不能被吞掉 */
export function splitInputLines(text: string): string[] {
  return String(text ?? '').split(/\r?\n/)
}
export function parseMarkdownLine(line: string): MarkdownLine {
  const m = line.match(LIST_MARKER)
  if (!m) return { list: false, ordered: false, start: 1, indent: 0, text: line }
  const ordered = /^\d/.test(m[2])
  return {
    list: true,
    ordered,
    start: ordered ? Number.parseInt(m[2], 10) : 1,
    indent: Math.floor(m[1].replace(/\t/g, '  ').length / 2),
    text: line.slice(m[0].length),
  }
}

export function sectionFromTemplate(t: SectionTemplate, id: string): ResumeSection {
  return {
    id,
    title: uiText(t.title),
    hidden: false,
    blocks: t.blocks.map((kind, i) => createBlock(kind, `${id}-${kind}-${i}`)),
  }
}

/** 模板插入后不再保留模板身份，用户可以继续往里加任意类型的块 */
export function createSection(templateId?: string): ResumeSection {
  const t = SECTION_TEMPLATES.find((x) => x.id === templateId)
  return t
    ? sectionFromTemplate(t, newId('sec'))
    : { id: newId('sec'), title: uiText('自定义区块'), hidden: false, blocks: [] }
}

/** 同一份简历里区块标题唯一：判断 title 是否已被其它区块占用 */
export function sectionTitleTaken(
  sections: ResumeSection[],
  title: string,
  exceptId?: string,
): boolean {
  return sections.some((s) => s.id !== exceptId && s.title === title)
}

/** 重复标题按序号区分：自定义区块、自定义区块 2…… */
export function uniqueSectionTitle(sections: ResumeSection[], base: string): string {
  let title = base
  let n = 2
  while (sectionTitleTaken(sections, title)) title = `${base} ${n++}`
  return title
}

/** 外部数据（MCP 写入 / 手改 JSON）可能带重名区块，读入时按序号区分 */
function dedupeSectionTitles(sections: ResumeSection[]): ResumeSection[] {
  const used = new Set<string>()
  for (const section of sections) {
    if (used.has(section.title)) {
      let title = section.title
      let n = 2
      while (used.has(title)) title = `${section.title} ${n++}`
      section.title = title
    }
    used.add(section.title)
  }
  return sections
}

export function emptyResume(): ResumeData {
  return {
    name: '',
    photo: '',
    role: '',
    siteUrl: '',
    infos: [],
    githubUser: '',
    summary: '',
    sections: DEFAULT_SECTION_TEMPLATES.map((t) => sectionFromTemplate(t, t.id)),
    theme: { hoverColors: { ...DEFAULT_HOVER_COLORS } },
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

const PHOTO_DATA_URL = /^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const MAX_PHOTO_LENGTH = 1_500_000

/** 只接受应用生成的图片 data URL，避免导入简历时把任意内容塞进 img[src] */
export function normalizePhoto(raw: unknown): string {
  const value = str(raw)
  if (!value || value.length > MAX_PHOTO_LENGTH) return ''
  return PHOTO_DATA_URL.test(value) ? value : ''
}

interface LegacyMetaLayout {
  subtitlePosition: EntryMetaPosition
  datePosition: EntryMetaPosition
}

const LEGACY_THEME_META_LAYOUT: LegacyMetaLayout = {
  subtitlePosition: 'below',
  datePosition: 'right',
}
const LEGACY_SECTION_META_LAYOUT: Record<string, Partial<LegacyMetaLayout>> = {
  education: { subtitlePosition: 'center' },
  experience: { subtitlePosition: 'center' },
}

function normalizeLegacyMetaLayout(raw: unknown): Partial<LegacyMetaLayout> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const value = raw as Record<string, unknown>
  const subtitlePosition = normalizeEntryMetaPosition(value.subtitlePosition)
  const datePosition = normalizeEntryMetaPosition(value.datePosition)
  return {
    ...(subtitlePosition ? { subtitlePosition } : {}),
    ...(datePosition ? { datePosition } : {}),
  }
}

function sectionMetaLayout(
  rawSection: any,
  id: string,
  themeLayout: Partial<LegacyMetaLayout>,
): LegacyMetaLayout {
  const explicit = normalizeLegacyMetaLayout(rawSection?.entryLayout)
  const defaults = LEGACY_SECTION_META_LAYOUT[id] ?? {}
  return {
    subtitlePosition:
      explicit.subtitlePosition ??
      defaults.subtitlePosition ??
      themeLayout.subtitlePosition ??
      LEGACY_THEME_META_LAYOUT.subtitlePosition,
    datePosition:
      explicit.datePosition ??
      defaults.datePosition ??
      themeLayout.datePosition ??
      LEGACY_THEME_META_LAYOUT.datePosition,
  }
}

/** 旧数据把时间拆在 start / end 两个字段里，迁移时拼成一段文本 */
function legacyPeriod(raw: any): string {
  return [str(raw?.start).trim(), str(raw?.end).trim()].filter(Boolean).join(' ~ ')
}

/** 旧数据的要点是纯文本数组，迁移成文本块同一套 Markdown 行（补 - 标记） */
function bodyLines(raw: any): string[] {
  if (Array.isArray(raw?.lines)) return raw.lines.map(str)
  return arr<string>(raw?.bullets)
    .map(str)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => (parseMarkdownLine(b).list ? b : `- ${b}`))
}

/** 旧数据的副标题 / 时间按各自位置落到新字段；同一位置撞车时合并，避免丢内容 */
function legacyMetaFields(raw: any, layout: LegacyMetaLayout) {
  const current = {
    metaCenter: str(raw?.metaCenter),
    metaRight: str(raw?.metaRight),
    metaBelow: str(raw?.metaBelow),
  }
  if (current.metaCenter || current.metaRight || current.metaBelow) return current

  const slots: Record<EntryMetaPosition, string> = { center: '', right: '', below: '' }
  const put = (slot: EntryMetaPosition, value: string) => {
    const text = value.trim()
    if (!text) return
    slots[slot] = slots[slot] ? `${slots[slot]} / ${text}` : text
  }
  put(layout.subtitlePosition, str(raw?.subtitle))
  put(layout.datePosition, str(raw?.period) || legacyPeriod(raw))
  return {
    metaCenter: slots.center,
    metaRight: slots.right,
    metaBelow: slots.below,
  }
}

function entryFields(raw: any, layout: LegacyMetaLayout) {
  return {
    unit: str(raw?.unit),
    ...legacyMetaFields(raw, layout),
    lines: bodyLines(raw),
  }
}

function projectFields(raw: any, layout: LegacyMetaLayout) {
  const lines: string[] = []
  const description = str(raw?.description).trim()
  if (description) {
    lines.push('**项目描述：**')
    lines.push(...splitTextLines(description).filter((l) => l.trim()))
  }
  const stack = str(raw?.stack).trim()
  if (stack) {
    lines.push('**技术栈：**')
    lines.push(...splitTextLines(stack).filter((l) => l.trim()))
  }
  return {
    unit: str(raw?.unit) || str(raw?.name),
    ...legacyMetaFields(raw, layout),
    lines: [...lines, ...bodyLines(raw)],
  }
}

function normalizeBlock(raw: any, layout: LegacyMetaLayout): SectionBlock {
  const id = str(raw?.id) || newId('blk')
  if (raw?.kind === 'project') {
    // 旧项目块带 name/description/stack，折成条目正文；新项目块与条目块同构
    const legacy = 'name' in raw || 'description' in raw || 'stack' in raw || 'bullets' in raw
    if (legacy) return { id, kind: 'entry', ...projectFields(raw, layout) }
    return { id, kind: 'project', ...entryFields(raw, layout) }
  }
  if (raw?.kind === 'entry') return { id, kind: 'entry', ...entryFields(raw, layout) }
  return { id, kind: 'text', lines: arr<string>(raw?.lines ?? raw?.items).map(str) }
}

function normalizeColumn(raw: unknown): SectionColumn | undefined {
  return raw === 'left' || raw === 'right' ? raw : undefined
}

function normalizeSection(raw: any, themeLayout: Partial<LegacyMetaLayout>): ResumeSection {
  const id = str(raw?.id) || newId('sec')
  const layout = sectionMetaLayout(raw, id, themeLayout)
  return {
    id,
    title: str(raw?.title) || uiText('自定义区块'),
    hidden: raw?.hidden === true,
    blocks: arr<any>(raw?.blocks).map((b) => normalizeBlock(b, layout)),
    ...(normalizeColumn(raw?.column) ? { column: normalizeColumn(raw?.column) } : {}),
  }
}

function normalizeSections(raw: any[], themeLayout: Partial<LegacyMetaLayout>): ResumeSection[] {
  const seen = new Set<string>()
  return arr<any>(raw)
    .map((s) => normalizeSection(s, themeLayout))
    .map((s) => {
      if (seen.has(s.id)) return { ...s, id: newId('sec') }
      seen.add(s.id)
      return s
    })
}

/** 旧格式：顶层五个数组 + customSections + sectionOrder/hiddenSections/sectionTitles → 统一容器 */
function legacySections(raw: any, themeLayout: Partial<LegacyMetaLayout>): ResumeSection[] {
  const hidden = new Set(arr<string>(raw?.hiddenSections))
  const titles: Record<string, string> =
    raw?.sectionTitles && typeof raw.sectionTitles === 'object' ? raw.sectionTitles : {}

  const builtins = DEFAULT_SECTION_TEMPLATES.map((t): ResumeSection => {
    const items = arr<any>(raw?.[t.id])
    const layout = sectionMetaLayout({ id: t.id }, t.id, themeLayout)
    let blocks: SectionBlock[] = []
    if (!items.length) {
      blocks = t.blocks.map((kind, i) => createBlock(kind, `${t.id}-${kind}-${i}`))
    } else if (t.blocks[0] === 'text') {
      blocks = [{ id: `${t.id}-text-0`, kind: 'text', lines: items.map(str) }]
    } else if (t.id === 'projects') {
      blocks = items.map((p, i) => ({
        id: `${t.id}-entry-${i}`,
        kind: 'entry' as const,
        ...projectFields(p, layout),
      }))
    } else {
      blocks = items.map((e, i) => ({
        id: `${t.id}-entry-${i}`,
        kind: 'entry' as const,
        ...entryFields(e, layout),
      }))
    }
    return {
      id: t.id,
      title: str(titles[t.id]) || t.title,
      hidden: hidden.has(t.id),
      blocks,
    }
  })

  const customs = arr<any>(raw?.customSections).map((c): ResumeSection => {
    const id = str(c?.id) || newId('sec')
    const items = arr<any>(c?.items)
    const layout = sectionMetaLayout({ id }, id, themeLayout)
    const blocks: SectionBlock[] =
      c?.kind === 'entrylist'
        ? items.length
          ? items.map((e, i) => ({
              id: `${id}-entry-${i}`,
              kind: 'entry' as const,
              ...entryFields(e, layout),
            }))
          : [createBlock('entry', `${id}-entry-0`)]
        : items.length
          ? [{ id: `${id}-text-0`, kind: 'text', lines: items.map(str) }]
          : [createBlock('text', `${id}-text-0`)]
    return {
      id,
      title: str(c?.title) || uiText('自定义区块'),
      hidden: hidden.has(id),
      blocks,
    }
  })

  const all = [...builtins, ...customs]
  const byId = new Map(all.map((s) => [s.id, s]))
  const seen = new Set<string>()
  const ordered: ResumeSection[] = []
  for (const id of arr<string>(raw?.sectionOrder)) {
    const s = byId.get(id)
    if (s && !seen.has(id)) {
      ordered.push(s)
      seen.add(id)
    }
  }
  for (const s of all) {
    if (!seen.has(s.id)) {
      ordered.push(s)
      seen.add(s.id)
    }
  }
  return ordered
}

function info(raw: any): InfoItem {
  const icon = normalizeInfoIcon(raw?.icon)
  return {
    label: str(raw?.label),
    value: str(raw?.value),
    kind: raw?.kind === 'link' ? 'link' : 'text',
    ...(icon ? { icon } : {}),
  }
}

/** 旧版 facts / contacts 合并成一条信息列表 */
function legacyInfos(raw: any): InfoItem[] {
  const facts: InfoItem[] = arr<any>(raw?.facts).map((f) => ({
    label: str(f?.label),
    value: str(f?.value),
    kind: 'text',
  }))
  const contacts: InfoItem[] = arr<any>(raw?.contacts).map((c) => {
    const href = str(c?.href) || undefined
    // 旧数据只有 href 没有显示值时，用 href 当显示内容
    const value = str(c?.value) || href || ''
    return {
      label: str(c?.label),
      value,
      kind: href ? ('link' as const) : ('text' as const),
    }
  })
  return [...facts, ...contacts]
}

/** 工作年限条目的内容：填起始年月（YYYY-MM），展示时自动换算成年限 */
const WORK_YEARS_LABEL = '工作年限'
const WORK_YEARS_RE = /工作年限|years of experience/i

export function isWorkYearsLabel(label: string): boolean {
  return WORK_YEARS_RE.test(label || '')
}

/** 工作年限条目的展示值：内容是 YYYY-MM 时换算成年限，否则原样显示（可手填「应届」等） */
function displayValueOf(item: InfoItem): string {
  if (isWorkYearsLabel(item.label || '')) {
    const years = workYears(item.value || '')
    if (years) return years
  }
  return item.value
}

/** 头部实际展示的信息，预览与导出共用 */
export function visibleInfos(data: ResumeData): InfoItem[] {
  return arr<InfoItem>(data?.infos)
    .map(info)
    .filter((item) => item.value.trim())
    .map((item) => ({ ...item, value: displayValueOf(item) }))
}

const GITHUB_HANDLE = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i

/**
 * 把用户填的链接目标规范成 PDF 可用的绝对 URI。
 * 裸邮箱 / 电话 / 域名自动补协议；微信号、中文这类无法成链的显示内容返回空串，
 * 避免生成 `href="wx-demo"` 之类相对地址——打印成 PDF 后点开只会跳到无效页面。
 */
export function normalizeInfoHref(raw: string): string {
  const s = (raw || '').trim()
  if (!s) return ''
  if (/^(https?:\/\/|mailto:|tel:|ftp:|\/\/)/i.test(s)) return s
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return `mailto:${s}`
  if (/^\+?[\d\s()-]{7,}$/.test(s)) return `tel:${s.replace(/\s/g, '')}`
  // 以字母/数字开头的域名或网址（github.com/ycub），补 https；相对路径不在此列
  if (/^[a-z0-9][^\s:/]*\.[^\s]+$/i.test(s) && !s.includes(':')) return `https://${s}`
  return ''
}

/** 链接形式的目标地址：从显示内容智能识别（裸用户名/邮箱/电话/域名自动补协议）；文本形式没有链接 */
export function infoLinkTarget(item: InfoItem): string {
  if (item.kind !== 'link') return ''
  const raw = item.value || ''
  // GitHub 条目填裸用户名时自动指向主页
  if (/github/i.test(item.label || '') && GITHUB_HANDLE.test(raw.trim())) {
    return `https://github.com/${raw.trim()}`
  }
  return normalizeInfoHref(raw)
}

/**
 * 设成了「链接」形式、却因内容不是网址 / 邮箱 / 电话而生成不了 <a href> 的条数。
 * 这类信息在 PDF 里是纯文本，导出前应提示用户补链接地址，否则会误以为链接失效。
 */
export function countInvalidLinks(data: ResumeData): number {
  return visibleInfos(data).filter(
    (item) => item.kind === 'link' && item.value.trim() && !infoLinkTarget(item),
  ).length
}

const LEGACY_SECTION_KEYS = [
  'skills',
  'education',
  'honors',
  'experience',
  'projects',
  'customSections',
  'sectionOrder',
  'hiddenSections',
  'sectionTitles',
  'sections',
  'facts',
  'contacts',
  'showInfoLabels',
  'showInfoIcons',
  'showSubtitle',
  'pdfFilename',
  'export',
  'workStart',
  'template',
]

export function normalizeResume(raw: any): ResumeData {
  const base = emptyResume()
  const safeRaw: Record<string, any> =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {}
  // 旧字段只在迁移时读取，不应再留在导出结果里
  for (const k of LEGACY_SECTION_KEYS) delete safeRaw[k]

  // 呈现开关统一收敛进 theme；兼容旧数据顶层的 showInfoLabels / showInfoIcons
  const rawTheme = (
    raw?.theme && typeof raw.theme === 'object' && !Array.isArray(raw.theme) ? raw.theme : {}
  ) as Record<string, any>
  const legacyThemeLayout = normalizeLegacyMetaLayout(rawTheme)
  const themeRest = { ...rawTheme }
  delete themeRest.subtitlePosition
  delete themeRest.datePosition
  delete themeRest.stylePreset
  delete themeRest.sectionHeading
  // 旧「模板」/旧 sectionHeading 拆成版面 + 标题装饰 + 对齐；显式的新字段优先
  const migrated = migrateStylePreset(rawTheme.stylePreset)
  const legacyHeading = migrateSectionHeading(rawTheme.sectionHeading)
  const theme: ResumeTheme = {
    ...(themeRest as ResumeTheme),
    hoverColors: normalizeHoverColors(rawTheme.hoverColors),
    headerStyle: rawTheme.headerStyle ?? (raw?.template === 'minimal' ? 'left' : undefined),
    layout: normalizeLayout(rawTheme.layout ?? migrated.layout),
    sectionHeadingStyle: normalizeSectionHeadingStyle(
      rawTheme.sectionHeadingStyle ??
        migrated.sectionHeadingStyle ??
        legacyHeading.sectionHeadingStyle,
    ),
    sectionHeadingAlign: normalizeSectionHeadingAlign(
      rawTheme.sectionHeadingAlign ??
        migrated.sectionHeadingAlign ??
        legacyHeading.sectionHeadingAlign,
    ),
    sectionHeadingBold:
      typeof rawTheme.sectionHeadingBold === 'boolean' ? rawTheme.sectionHeadingBold : true,
    sectionHeadingFont: normalizeSectionHeadingFont(rawTheme.sectionHeadingFont),
    showInfoLabels:
      typeof raw?.showInfoLabels === 'boolean'
        ? raw.showInfoLabels
        : typeof rawTheme.showInfoLabels === 'boolean'
          ? rawTheme.showInfoLabels
          : true,
    showInfoIcons:
      typeof raw?.showInfoIcons === 'boolean'
        ? raw.showInfoIcons
        : typeof rawTheme.showInfoIcons === 'boolean'
          ? rawTheme.showInfoIcons
          : true,
  }
  const migratedInfos = Array.isArray(raw?.infos) ? arr<any>(raw.infos).map(info) : legacyInfos(raw)
  const hasWorkYearsItem = migratedInfos.some((i) => /工作年限/.test(i.label || ''))
  if (str(raw?.workStart) && !hasWorkYearsItem) {
    migratedInfos.push({ label: WORK_YEARS_LABEL, value: str(raw.workStart), kind: 'text' })
  }
  const sections = dedupeSectionTitles(
    Array.isArray(raw?.sections)
      ? normalizeSections(raw.sections, legacyThemeLayout)
      : legacySections(raw, legacyThemeLayout),
  )
  // 旧「两栏」模板把教育经历放左栏，迁移时保持原样
  if (theme.layout === 'columns' && migrated.layout === 'columns') {
    const education = sections.find((s) => s.id === 'education')
    if (education && !education.column) education.column = 'left'
  }
  return {
    ...safeRaw,
    ...base,
    name: str(raw?.name),
    photo: normalizePhoto(raw?.photo),
    role: str(raw?.role),
    siteUrl: str(raw?.siteUrl),
    infos: migratedInfos,
    githubUser: str(raw?.githubUser),
    summary: str(raw?.summary),
    sections,
    theme,
  }
}

export function validateResume(data: ResumeData): string[] {
  const errors: string[] = []
  if (!data?.name || !String(data.name).trim()) errors.push(uiText('请填写姓名'))
  return errors
}

export function sectionOf(data: ResumeData, id: string): ResumeSection | undefined {
  return (data.sections || []).find((s) => s.id === id)
}

export function blockOf(
  data: ResumeData,
  sectionId: string,
  blockId: string,
): SectionBlock | undefined {
  return sectionOf(data, sectionId)?.blocks.find((b) => b.id === blockId)
}

export function orderedSections(data: ResumeData): ResumeSection[] {
  return [...(data.sections || [])]
}

export function visibleSections(data: ResumeData): ResumeSection[] {
  return orderedSections(data).filter((s) => !s.hidden)
}

export function sectionTitle(data: ResumeData, id: string): string {
  return sectionOf(data, id)?.title || uiText('自定义区块')
}

export function blockHasContent(b: SectionBlock): boolean {
  if (b.kind === 'text') return b.lines.some((l) => l.trim())
  return (
    [b.unit, b.metaCenter, b.metaRight, b.metaBelow].some((v) => v.trim()) ||
    b.lines.some((l) => l.trim())
  )
}

export function sectionHasContent(s: ResumeSection): boolean {
  return s.blocks.some(blockHasContent)
}

export function workYears(workStart: string, now: Date = new Date()): string {
  const m = /^(\d{4})-(\d{2})$/.exec(workStart.trim())
  if (!m) return ''
  const from = new Date(Number(m[1]), Number(m[2]) - 1, 1)
  if (from > now) return ''
  let months = (now.getFullYear() - from.getFullYear()) * 12 + (now.getMonth() - from.getMonth())
  months = Math.max(0, months)
  const y = Math.floor(months / 12)
  const mo = months % 12
  if (y && mo) return uiText('{y} 年 {mo} 个月', { y, mo })
  if (y) return uiText('{y} 年', { y })
  return uiText('{mo} 个月', { mo })
}

/** 从 GitHub 信息条目的显示值里解析用户名：支持裸用户名、github.com/xxx、完整链接 */
function handleFromGithubValue(value: string): string {
  const s = (value || '').trim()
  if (!s) return ''
  const inUrl = /github\.com\/([a-z\d][a-z\d-]{0,38})/i.exec(s)
  if (inUrl) return inUrl[1]
  return GITHUB_HANDLE.test(s) ? s : ''
}

/** 贡献图的数据来源：GitHub 信息条目的值；旧数据没有信息条目时回退到独立的 githubUser 字段 */
export function githubHandleOf(data: ResumeData): string {
  const item = (data?.infos || []).find((i) => /github/i.test(i.label || ''))
  const fromItem = handleFromGithubValue(item?.value || '')
  if (fromItem) return fromItem
  return GITHUB_HANDLE.test((data?.githubUser || '').trim()) ? (data?.githubUser || '').trim() : ''
}
