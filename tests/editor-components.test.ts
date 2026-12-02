import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { useResumeClipboard } from '../src/lib/resume-clipboard'
import SectionForm from '../src/components/editor/SectionForm.vue'
import SectionEditorPane from '../src/components/editor/SectionEditorPane.vue'
import BasicsForm from '../src/components/editor/BasicsForm.vue'
import OutlinePanel from '../src/components/editor/OutlinePanel.vue'
import StylePanel from '../src/components/editor/StylePanel.vue'
import MarkdownEditor from '../src/components/editor/MarkdownEditor.vue'
import ResumePreview from '../src/components/editor/ResumePreview.vue'
import SectionBlock from '../src/components/resume/parts/SectionBlock.vue'
import InfoList from '../src/components/resume/parts/InfoList.vue'
import EditorToolbar from '../src/components/editor/EditorToolbar.vue'
import { iconOf } from '../src/components/resume/parts/info-icons'
import {
  normalizeResume,
  normalizeInfoIcon,
  INFO_PRESETS,
  ADDABLE_SECTION_TEMPLATES,
} from '../src/lib/resume-model'
import { resolveTheme } from '../src/lib/resume-theme'
import { useResumeEditor } from '../src/composables/useResumeEditor'

vi.mock('@ui-sdk/vue/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

beforeEach(() => useResumeClipboard().clear())

describe('SectionForm', () => {
  it('entrylist 按位置提供三个独立输入框', () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        experience: [{ unit: 'X', subtitle: 'Y', period: '', bullets: [] }],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'experience', editor } })
    expect(w.find('[data-block-id]').classes()).not.toContain('lg:hidden')
    expect(
      w.find('input[placeholder="区块标题"]').element.closest('[class*="lg:hidden"]'),
    ).toBeNull()
    expect(w.find('[aria-label="添加块"]').element.closest('[class*="lg:hidden"]')).toBeNull()
    const placeholders = w.findAll('input, textarea').map((n) => n.attributes('placeholder'))
    expect(placeholders.some((p) => p?.startsWith('单位/学校'))).toBe(true)
    expect(placeholders.some((p) => p?.startsWith('显示在标题中间'))).toBe(true)
    expect(placeholders.some((p) => p?.startsWith('显示在标题右侧'))).toBe(true)
    expect(placeholders.some((p) => p?.startsWith('显示在标题下方'))).toBe(true)
  })

  it('区块级位置控件已移除', () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        sections: [
          {
            id: 'custom',
            title: '自定义',
            hidden: false,
            blocks: [{ id: 'b', kind: 'entry', unit: '单位', lines: [] }],
          },
        ],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'custom', editor } })

    expect(w.find('[aria-label="区块副标题位置"]').exists()).toBe(false)
    expect(w.find('[aria-label="区块时间位置"]').exists()).toBe(false)
    expect(data.value.sections[0]).not.toHaveProperty('entryLayout')
  })

  it('textlist 渲染条目的 textarea', () => {
    const data = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'skills', editor } })
    expect(w.findAll('textarea').length).toBeGreaterThan(0)
  })

  it('添加块入口的菜单不带搜索框', async () => {
    const data = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, {
      props: { data: data.value, sectionId: 'skills', editor },
      attachTo: document.body,
    })
    await openAddPicker(w)
    expect(addPopover()?.querySelector('[data-search]')).toBeFalsy()
    expect(
      Array.from(addPopover()?.querySelectorAll('[data-slot="add-option"]') ?? []).map((e) =>
        e.textContent?.trim(),
      ),
    ).toEqual(['文本块', '条目块', '项目块'])
    w.unmount()
  })

  it('文本块合并为单个输入框，按行原样写回 Markdown', async () => {
    const data = ref(normalizeResume({ name: 'A', skills: ['Vue', 'React'] }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'skills', editor } })
    const area = w.find('textarea')
    expect(w.findAll('textarea')).toHaveLength(1)
    expect(area.element.parentElement?.classList.contains('lg:hidden')).toBe(false)
    expect((area.element as HTMLTextAreaElement).value).toBe('Vue\nReact')
    await area.setValue('- Vue 3\n* TypeScript\n补充说明')
    await area.trigger('blur')
    const block = data.value.sections.find((s) => s.id === 'skills')!.blocks[0]
    expect(block.kind === 'text' && block.lines).toEqual(['- Vue 3', '* TypeScript', '补充说明'])
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe(
      '- Vue 3\n* TypeScript\n补充说明',
    )
    w.unmount()
  })

  it('输入列表标记「- 」时保留尾随空格，空格不会被吞掉', async () => {
    const data = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'skills', editor } })
    const area = w.find('textarea')
    await area.setValue('-')
    const ta = area.element as HTMLTextAreaElement
    ta.setSelectionRange(1, 1)
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
    await nextTick()
    const block = data.value.sections.find((s) => s.id === 'skills')!.blocks[0]
    expect(block.kind === 'text' && block.lines).toEqual(['- '])
    expect(ta.value).toBe('- ')
    w.unmount()
  })

  it('项目经历默认放项目块，字段按项目语义提示', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'projects', editor } })
    const project = data.value.sections.find((s) => s.id === 'projects')!.blocks[0]
    expect(project.kind).toBe('project')
    expect(w.text()).toContain('项目块')
    const placeholders = w.findAll('input, textarea').map((n) => n.attributes('placeholder'))
    expect(placeholders).toContain('项目名称（如 XX 简历生成器）')
    expect(placeholders).toContain('显示在标题中间，如 独立开发 / 前端负责人')
    expect(placeholders).toContain('显示在标题下方，如 Vue 3 + TypeScript + Vite')
    expect(placeholders.some((p) => p?.startsWith('项目描述与要点'))).toBe(true)
    w.unmount()
  })

  it('添加块面板可以直接添加项目块', async () => {
    const data = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, {
      props: { data: data.value, sectionId: 'skills', editor },
      attachTo: document.body,
    })
    await openAddPicker(w)
    addOption('项目块')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    const blocks = data.value.sections.find((s) => s.id === 'skills')!.blocks
    expect(blocks.map((b) => b.kind)).toEqual(['text', 'project'])
    w.unmount()
  })

  it('右侧位置只有一个自由输入框，可留空、不限格式', async () => {
    const data = ref(normalizeResume({ name: 'A', projects: [{ name: 'P' }] }))
    const editor = useResumeEditor(data)
    const w = mount(SectionForm, { props: { data: data.value, sectionId: 'projects', editor } })

    // 位置由输入框本身决定，字段说明放在 placeholder 上
    const placeholders = w.findAll('input, textarea').map((n) => n.attributes('placeholder'))
    expect(placeholders.filter((p) => p?.startsWith('显示在标题右侧'))).toHaveLength(1)
    expect(w.find('[data-slot="date-ongoing"]').exists()).toBe(false)

    const input = w.find('input[placeholder^="显示在标题右侧"]')
    const project: any = data.value.sections.find((s) => s.id === 'projects')!.blocks[0]
    await input.setValue('2025-03 ~ 2025-06')
    expect(project.metaRight).toBe('2025-03 ~ 2025-06')
    // 这个位置不一定是时间，任意说明原样保存
    await input.setValue('大三上')
    expect(project.metaRight).toBe('大三上')
    await input.setValue('')
    expect(project.metaRight).toBe('')
  })
})

// 添加面板是点击打开的弹层，从 document 里找当前打开的那一个
async function openAddPicker(w: ReturnType<typeof mount>) {
  ;(w.find('button[aria-label^="添加"]').element as HTMLElement).click()
  await vi.waitFor(() => {
    const pop = document.querySelector('[data-slot="popover-content"][data-open]')
    expect(pop).toBeTruthy()
    expect(pop!.hasAttribute('data-ending-style')).toBe(false)
  })
  await nextTick()
}

function addPopover(): Element | undefined {
  return document.querySelector('[data-slot="popover-content"][data-open]') ?? undefined
}

function addOption(text: string): Element | undefined {
  return Array.from(addPopover()?.querySelectorAll('[data-slot="add-option"]') ?? []).find((el) =>
    (el.textContent || '').includes(text),
  )
}

function addFallback(): Element | undefined {
  return addPopover()?.querySelector('[data-slot="add-fallback"]') ?? undefined
}

/** 图标选择器：点击触发按钮后等弹出层展开 */
async function openIconPicker(w: ReturnType<typeof mount>) {
  ;(w.find('button[aria-label^="更改"]').element as HTMLElement).click()
  await vi.waitFor(() => {
    const pop = document.querySelector('[data-slot="popover-content"][data-open]')
    expect(pop).toBeTruthy()
    expect(pop!.hasAttribute('data-ending-style')).toBe(false)
  })
  await nextTick()
}

function iconOption(text: string): Element | undefined {
  const pop = document.querySelector('[data-slot="popover-content"][data-open]')
  return Array.from(pop?.querySelectorAll('[role="radio"]') ?? []).find((el) =>
    (el.getAttribute('aria-label') || el.textContent || '').includes(text),
  )
}

function clearIconButton(): Element | undefined {
  const pop = document.querySelector('[data-slot="popover-content"][data-open]')
  return Array.from(pop?.querySelectorAll('button') ?? []).find(
    (el) => el.textContent?.trim() === '清除',
  )
}

describe('信息图标可更改', () => {
  it('图标只认手动指定：未指定不显示、非法值丢弃、合法值保留', () => {
    const item = normalizeResume({
      infos: [{ label: '电话', value: '13800000000', kind: 'link' }],
    }).infos[0]
    expect(iconOf(item)).toBeNull()
    expect(iconOf({ ...item, icon: 'simple-icons:github' })).toBeTruthy()
    expect(normalizeInfoIcon('lucide:phone')).toBe('lucide:phone')
    expect(normalizeInfoIcon('simple-icons:juejin')).toBe('simple-icons:juejin')
    expect(normalizeInfoIcon('phone')).toBeUndefined()
    expect(normalizeInfoIcon('lucide:')).toBeUndefined()
    expect(
      normalizeResume({ infos: [{ ...item, icon: 'none' as any }] }).infos[0].icon,
    ).toBeUndefined()
    expect(normalizeResume({ infos: [{ ...item, icon: 'nope' }] }).infos[0].icon).toBeUndefined()
    expect(normalizeResume({ infos: [{ ...item, icon: 'lucide:mail' }] }).infos[0].icon).toBe(
      'lucide:mail',
    )
    expect(normalizeResume({ infos: [{ ...item, icon: 'mdi:rocket' }] }).infos[0].icon).toBe(
      'mdi:rocket',
    )
  })

  it('图标选择器写入 icon 并可撤销', async () => {
    const data = ref(normalizeResume({ infos: [{ label: '电话', value: '123', kind: 'link' }] }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })

    await openIconPicker(w)
    expect(iconOption('位置')).toBeDefined()
    iconOption('位置')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(data.value.infos[0].icon).toBe('lucide:map-pin')
    expect(iconOf(data.value.infos[0])).toBeTruthy()
    editor.undo()
    expect(data.value.infos[0].icon).toBeUndefined()
    w.unmount()
  })

  it('选「清除」清掉手动图标', async () => {
    const data = ref(
      normalizeResume({
        infos: [{ label: '电话', value: '123', kind: 'link', icon: 'simple-icons:github' }],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })

    await openIconPicker(w)
    expect(clearIconButton()).toBeDefined()
    clearIconButton()!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(data.value.infos[0].icon).toBeUndefined()
    expect(iconOf(data.value.infos[0])).toBeNull()
    w.unmount()
  })

  it('搜索可选到在线图标', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ icons: ['mdi:rocket'], total: 1 }), { status: 200 }),
      )
    try {
      const data = ref(normalizeResume({ infos: [{ label: '', value: '', kind: 'text' }] }))
      const editor = useResumeEditor(data)
      const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })

      await openIconPicker(w)
      await w.find('[data-search]').setValue('rocket')
      await vi.waitFor(() => expect(iconOption('Rocket')).toBeDefined())
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/search?query=rocket'))
      iconOption('Rocket')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await nextTick()
      expect(data.value.infos[0].icon).toBe('mdi:rocket')
      expect(iconOf(data.value.infos[0])).toBeTruthy()

      editor.undo()
      expect(data.value.infos[0].icon).toBeUndefined()
      w.unmount()
    } finally {
      fetchMock.mockRestore()
    }
  })

  it('搜索可选到品牌图标', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ icons: ['simple-icons:juejin'], total: 1 }), { status: 200 }),
      )
    try {
      const data = ref(normalizeResume({ infos: [{ label: '', value: '', kind: 'text' }] }))
      const editor = useResumeEditor(data)
      const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })

      await openIconPicker(w)
      await w.find('[data-search]').setValue('juejin')
      await vi.waitFor(() => expect(iconOption('Juejin')).toBeDefined())
      iconOption('Juejin')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await nextTick()
      expect(data.value.infos[0].icon).toBe('simple-icons:juejin')
      expect(iconOf(data.value.infos[0])).toBeTruthy()
      w.unmount()
    } finally {
      fetchMock.mockRestore()
    }
  })

  it('预览只渲染手动指定的图标', () => {
    const data = normalizeResume({
      infos: [
        { label: '电话', value: '123', kind: 'link' },
        { label: '城市', value: '广州', kind: 'text', icon: 'simple-icons:github' },
      ],
    })
    const w = mount(InfoList, { props: { data } })
    expect(w.findAll('.r-info-icon')).toHaveLength(1)
    w.unmount()
  })
})

describe('预设默认图标', () => {
  it('按预设添加的信息带图标，自定义信息不带', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    editor.addInfo(INFO_PRESETS.find((p) => p.label === '电话'))
    editor.addInfo()
    expect(data.value.infos[0]).toMatchObject({ label: '电话', kind: 'link', icon: 'lucide:phone' })
    expect(data.value.infos[1].icon).toBeUndefined()
  })

  it('每个常用信息预设都配了合法图标', async () => {
    for (const p of INFO_PRESETS) {
      expect(normalizeInfoIcon(p.icon)).toBe(p.icon)
      expect(iconOf({ label: p.label, value: '', kind: p.kind, icon: p.icon })).toBeTruthy()
    }
    // 非空新建简历模板的信息条目也都带图标
    const { RESUME_PRESETS } = await import('../src/lib/resume-presets')
    for (const preset of RESUME_PRESETS) {
      for (const item of preset.build().infos) {
        expect(normalizeInfoIcon(item.icon)).toBe(item.icon)
      }
    }
  })

  it('空库种子里的信息也带图标', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const seed = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'public/seed/default.json'), 'utf8'),
    )
    expect(seed.infos.length).toBeGreaterThan(0)
    for (const item of seed.infos) expect(normalizeInfoIcon(item.icon)).toBe(item.icon)
  })

  it('添加信息面板的预设项带图标，自定义项无图标', async () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })
    await openAddPicker(w)
    const items = Array.from(addPopover()?.querySelectorAll('[data-slot="add-option"]') ?? [])
    expect(items.find((el) => el.textContent?.includes('电话'))?.querySelector('svg')).toBeTruthy()
    expect(addFallback()?.textContent?.trim()).toBe('自定义信息')
    expect(addFallback()?.querySelector('svg')).toBeNull()
    w.unmount()
  })
})

describe('BasicsForm', () => {
  it('渲染统一的信息编辑区，不再区分状态信息与联系方式', () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        role: '前端',
        infos: [
          { label: '所在城市', value: '广州', kind: 'text' },
          {
            label: '邮箱',
            value: 'a@b.com',
            kind: 'link',
          },
        ],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.text()).toContain('求职意向')
    expect(w.text()).toContain('更多信息')
    expect(w.text()).toContain('图标')
    expect(w.text()).toContain('名称')
    expect(w.text()).not.toContain('状态信息')
    expect(w.text()).not.toContain('联系方式')
    // 链接形式的条目不再有独立链接地址输入框；识别成功时不显示任何提示
    expect(w.find('input[placeholder*="链接地址"]').exists()).toBe(false)
    expect(w.find('[data-link-hint]').exists()).toBe(false)
  })

  it('照片区直接点缩略图上传，没有独立的选图按钮', () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.text()).toContain('上传照片')
    expect(w.text()).not.toContain('选择照片')
    expect(w.find('input[type="file"]').attributes('accept')).toBe(
      'image/jpeg,image/png,image/webp',
    )
    expect(w.text()).toContain('JPG / PNG / WebP，不超过 10MB')
    w.unmount()
  })

  it('选择了非图片文件时给出类型提示', async () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    const input = w.find('input[type="file"]').element as HTMLInputElement
    const file = new File(['x'], 'a.txt', { type: 'text/plain' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await w.find('input[type="file"]').trigger('change')
    await nextTick()
    expect(w.text()).toContain('请选择 JPG、PNG 或 WebP 图片')
    w.unmount()
  })

  it('基本信息提供照片上传、预览与移除', async () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const data = ref(normalizeResume({ name: 'A', photo, theme: { headerStyle: 'left' } }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.find('input[type="file"]').exists()).toBe(true)
    expect(w.find('img[alt="照片预览"]').attributes('src')).toBe(photo)
    expect(w.text()).not.toContain('居中对齐时隐藏照片')
    const layouts = w
      .findAll('button[aria-pressed]')
      .filter((b) => ['左对齐', '居中', '右对齐'].includes(b.text().trim()))
    expect(layouts.map((b) => b.text().trim())).toEqual(['左对齐', '居中', '右对齐'])
    expect(layouts[0].attributes('aria-pressed')).toBe('true')

    const center = layouts[1]
    await center.trigger('click')
    expect(data.value.theme.headerStyle).toBe('center')
    await nextTick()
    expect(w.text()).not.toContain('居中对齐时隐藏照片')

    await layouts[2].trigger('click')
    expect(data.value.theme.headerStyle).toBe('right')
    expect(w.text()).toContain('更换照片')
    const remove = w.find('button[aria-label="移除照片"]')
    expect(remove.exists()).toBe(true)
    await remove.trigger('click')
    expect(data.value.photo).toBe('')
    expect(w.text()).toContain('上传照片')
    editor.undo()
    expect(data.value.photo).toBe(photo)
  })

  it('添加信息写入 infos 并可撤销', async () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })
    await openAddPicker(w)
    addFallback()!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(data.value.infos).toHaveLength(1)
    expect(data.value.infos[0]).toMatchObject({ label: '', kind: 'text' })
    editor.undo()
    expect(data.value.infos).toHaveLength(0)
  })

  it('常用信息集中在添加信息菜单里，按预设形式添加', async () => {
    const data = ref(normalizeResume({ name: 'A', infos: [{ label: '邮箱', value: 'a@b.com' }] }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })

    await openAddPicker(w)
    expect(addOption('邮箱')).toBeDefined()
    expect(addOption('电话')).toBeDefined()

    // 选中后菜单会关闭，每次都要重新打开
    addOption('电话')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(data.value.infos[1]).toMatchObject({ label: '电话', kind: 'link' })

    await openAddPicker(w)
    addOption('GitHub')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(data.value.infos[2]).toMatchObject({ label: 'GitHub', kind: 'link' })

    await openAddPicker(w)
    addOption('城市')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(data.value.infos[3]).toMatchObject({ label: '城市', kind: 'text' })

    editor.undo()
    editor.undo()
    editor.undo()
    expect(data.value.infos.map((i) => i.label)).toEqual(['邮箱'])
  })

  it('添加信息支持搜索过滤与回车选择', async () => {
    const data = ref(normalizeResume({ name: 'A' }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor }, attachTo: document.body })

    await openAddPicker(w)
    await w.find('[data-search]').setValue('邮')
    await nextTick()
    const options = Array.from(addPopover()!.querySelectorAll('[data-slot="add-option"]')).map(
      (el) => (el.textContent || '').trim(),
    )
    expect(options).toEqual(['邮箱'])

    await w.find('[data-search]').trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(data.value.infos[0]).toMatchObject({ label: '邮箱', kind: 'link' })
    w.unmount()
  })

  it('信息可调整顺序且可撤销', async () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        infos: [
          { label: '城市', value: '广州' },
          { label: '状态', value: '在职' },
        ],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.find('button[aria-label="上移信息"]').attributes('disabled')).toBeDefined()
    await w.findAll('button[aria-label="下移信息"]')[0].trigger('click')
    expect(data.value.infos.map((f) => f.label)).toEqual(['状态', '城市'])
    editor.undo()
    expect(data.value.infos.map((f) => f.label)).toEqual(['城市', '状态'])
  })

  it('链接形式显示解析后的目标，目标无效时提示不会生成可点击链接', () => {
    const data = ref(
      normalizeResume({
        infos: [
          { label: '邮箱', value: 'a@b.com', kind: 'link' },
          { label: 'GitHub', value: '个人主页', kind: 'link' },
        ],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    // 邮箱识别成功无提示；GitHub 填无效内容才显示橙色警告
    const hints = w.findAll('[data-link-hint]')
    expect(hints).toHaveLength(1)
    expect(hints[0].text()).toContain('不会生成可点击链接')
  })

  it('常用信息形式固定：不显示形式切换，旧数据形式被钉回', () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        // 旧数据里电话可能是文本形式，命中固定映射后自动钉回链接
        infos: [{ label: '电话', value: '13800000000', kind: 'text' }],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.find('button[aria-label="链接形式"]').exists()).toBe(false)
    expect(w.find('button[aria-label="文本形式"]').exists()).toBe(false)
    expect(data.value.infos[0].kind).toBe('link')
    // 链接目标直接从内容识别，不再有独立输入框；识别成功无提示
    expect(w.find('input[placeholder*="链接地址"]').exists()).toBe(false)
    expect(w.find('[data-link-hint]').exists()).toBe(false)
  })

  it('自定义信息保留文本/链接切换', async () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        infos: [{ label: '爱好', value: '爬山', kind: 'text' }],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.find('button[aria-label="链接形式"]').exists()).toBe(true)
    await w.find('button[aria-label="链接形式"]').trigger('click')
    expect(data.value.infos[0].kind).toBe('link')
    await nextTick()
    // 切成链接后内容识别不出，显示橙色警告；改成网址后警告消失
    expect(w.find('[data-link-hint]').text()).toContain('未识别到有效链接')
    await w.find('input[placeholder*="内容"]').setValue('https://a.com')
    expect(w.find('[data-link-hint]').exists()).toBe(false)
    editor.undo()
    expect(data.value.infos[0].kind).toBe('text')
  })

  it('信息名称总开关写入 theme', async () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        infos: [{ label: '电话', value: '123', kind: 'text' }],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.find('[aria-label="第 1 条信息点击复制"]').exists()).toBe(false)
    await w.find('[aria-label="显示信息名称"]').trigger('click')
    expect(data.value.theme.showInfoLabels).toBe(false)
  })

  it('GitHub 条目内嵌贡献图开关，写入 theme 且可撤销', async () => {
    const data = ref(
      normalizeResume({
        name: 'A',
        infos: [{ label: 'GitHub', value: 'octocat', kind: 'link' }],
      }),
    )
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    const toggle = w.find('[aria-label="显示 GitHub 贡献图"]')
    expect(toggle.exists()).toBe(true)
    await toggle.trigger('click')
    expect(data.value.theme.showContrib).toBe(false)
    editor.undo()
    // 撤销后回到未设置状态，按语义默认显示
    expect(resolveTheme(data.value.theme).showContrib).toBe(true)
  })

  it('非 GitHub 条目不显示贡献图开关', () => {
    const data = ref(normalizeResume({ name: 'A', infos: [{ label: '电话', value: '123' }] }))
    const editor = useResumeEditor(data)
    const w = mount(BasicsForm, { props: { data: data.value, editor } })
    expect(w.find('[aria-label="显示 GitHub 贡献图"]').exists()).toBe(false)
  })
})

describe('OutlinePanel', () => {
  it('顺序变化后回写 editor.reorderSections', async () => {
    const data = normalizeResume({ name: 'A', skills: ['Vue'], honors: ['省级奖项'] })
    const editor = { reorderSections: vi.fn(), toggleSection: vi.fn(), setSectionTitle: vi.fn() }
    const w = mount(OutlinePanel, { props: { data, editor, active: 'skills' } })

    const order = (w.vm as any).order as string[]
    expect(order.length).toBeGreaterThan(1)
    const swapped = [order[1], order[0], ...order.slice(2)]
    order[0] = swapped[0]
    order[1] = swapped[1]
    await nextTick()

    expect(editor.reorderSections).toHaveBeenCalledTimes(1)
    expect(editor.reorderSections).toHaveBeenCalledWith(swapped)
    w.unmount()
  })

  it('拖拽手柄保留键盘排序，不再重复显示上下按钮', async () => {
    const data = normalizeResume({ name: 'A', skills: ['Vue'], honors: ['省级奖项'] })
    const editor = { reorderSections: vi.fn(), toggleSection: vi.fn(), setSectionTitle: vi.fn() }
    const w = mount(OutlinePanel, { props: { data, editor, active: 'skills' } })

    expect(w.find(`button[aria-label^="上移 "]`).exists()).toBe(false)
    expect(w.find(`button[aria-label^="下移 "]`).exists()).toBe(false)
    const handle = w.find(
      `button[aria-label="拖动 ${w.text().includes('专业技能') ? '专业技能' : '教育经历'} 排序"]`,
    )
    expect(handle.exists()).toBe(true)

    await handle.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(editor.reorderSections).toHaveBeenCalledTimes(1)
    expect((w.vm as any).order[0]).not.toBe(data.sections[0].id)
    w.unmount()
  })

  it('添加区块面板列出全部常用区块，删掉的默认区块也能重新添加', async () => {
    const data = normalizeResume({ name: 'A' })
    const editor = { reorderSections: vi.fn(), toggleSection: vi.fn() }
    const w = mount(OutlinePanel, {
      props: { data, editor, active: 'basics' },
      attachTo: document.body,
    })
    await openAddPicker(w)

    const current = addPopover()!
    const options = Array.from(current.querySelectorAll('[data-slot="add-option"]')).map((el) =>
      (el.textContent || '').trim(),
    )
    expect(options).toHaveLength(ADDABLE_SECTION_TEMPLATES.length)
    // 默认区块也在列表里：删掉教育经历 / 荣誉奖项后可以重新添加
    expect(options).toContain('教育经历')
    expect(options).toContain('荣誉奖项')
    expect(options).toContain('专业技能')
    expect(options).toContain('实习经历')
    expect(options).not.toContain('开源贡献')
    expect(options).not.toContain('主修课程')
    expect(current.textContent).not.toContain('标准区块')
    expect(current.textContent).not.toContain('常用区块')
    expect(current.textContent).not.toContain('区块模板')
    // 顶部搜索框
    expect(current.querySelector('[data-search]')).toBeTruthy()
    // 自定义项固定在滚动区之外
    const fallback = addFallback()!
    expect(fallback.textContent?.trim()).toBe('空白区块')
    const scroller = current.querySelector('[data-slot="add-scroll"]')!
    expect(scroller.contains(fallback)).toBe(false)
    expect(scroller.className).toContain('overflow-y-auto')
    w.unmount()
  })
})

function stubResizeObserver() {
  const ro = { cb: null as ((entries: Array<{ target: Element }>) => void) | null }
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: (entries: Array<{ target: Element }>) => void) {
        ro.cb = cb
      }
      observe() {}
      disconnect() {}
    },
  )
  return ro
}

function mockRect(el: Element, top: number, height: number) {
  Object.defineProperty(el, 'getBoundingClientRect', {
    value: () => ({ top, height }),
    configurable: true,
  })
}

// 只给文本行指定 rect，容器 rect 由子元素自底向上推导，模拟真实排版
function mockLineLayout(root: Element, lines: Map<Element, [number, number]>) {
  const visit = (el: Element): [number, number] => {
    const own = lines.get(el)
    if (own) {
      mockRect(el, own[0], own[1])
      return own
    }
    const kids = Array.from(el.children).map(visit)
    if (!kids.length) {
      mockRect(el, 0, 0)
      return [0, 0]
    }
    const top = Math.min(...kids.map((k) => k[0]))
    const bottom = Math.max(...kids.map((k) => k[0] + k[1]))
    mockRect(el, top, bottom - top)
    return [top, bottom - top]
  }
  visit(root)
}

describe('SectionEditorPane 块定位', () => {
  it('块 id 变化时滚动到对应卡片并聚焦第一个输入框', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView')
    const scrollIntoView = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    try {
      const data = ref(normalizeResume({ name: 'A', skills: ['Vue', 'React'] }))
      const editor = useResumeEditor(data)
      const skills = data.value.sections.find((s) => s.id === 'skills')!
      const blockId = skills.blocks[0].id
      const w = mount(SectionEditorPane, {
        props: {
          data: data.value,
          active: 'skills',
          title: '专业技能',
          editor,
          focusedBlock: null,
          focusNonce: 0,
        },
      })
      const card = w
        .findAll('[data-block-id]')
        .find((el) => el.attributes('data-block-id') === blockId)
      expect(card).toBeTruthy()
      const textarea = card!.find('textarea').element as HTMLTextAreaElement
      const focus = vi.spyOn(textarea, 'focus')
      await w.setProps({ focusedBlock: blockId, focusNonce: 1 } as any)
      await nextTick()
      expect(scrollIntoView).toHaveBeenCalled()
      expect(focus).toHaveBeenCalledWith({ preventScroll: true })
      w.unmount()
    } finally {
      if (descriptor) Object.defineProperty(Element.prototype, 'scrollIntoView', descriptor)
      else Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })
})

describe('ResumePreview 预览模式', () => {
  it('可切换连续 / 分页，且源文档始终完整', async () => {
    const ro = stubResizeObserver()
    try {
      const data = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
      const w = mount(ResumePreview, { props: { data: data.value } })
      const toggle = w.find('button[aria-label="切换预览模式"]')
      expect(toggle.text()).toContain('连续')
      expect(w.findAll('[data-testid="preview-page"]')).toHaveLength(0)

      // 源文档高 3000px，内容 2880px，按 1000px/页 ≈ 3 页
      const source = w.find('[data-testid="preview-source"]').element
      Object.defineProperty(source, 'offsetHeight', { value: 3000, configurable: true })
      ro.cb?.([{ target: source }])
      await nextTick()

      await toggle.trigger('click')
      expect(toggle.text()).toContain('分页')
      expect(w.findAll('[data-testid="preview-page"]')).toHaveLength(3)
      expect((w.vm as any).getDocumentHtml()).toContain('resume-doc')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('自适应缩放按实际内容宽度计算，窄屏不重复扣留白', async () => {
    const ro = stubResizeObserver()
    try {
      const w = mount(ResumePreview, {
        props: { data: normalizeResume({ name: 'A' }) },
        attachTo: document.body,
      })
      const wrapEl = w.find('.preview-wrap').element as HTMLElement
      Object.defineProperty(wrapEl, 'clientWidth', { value: 400, configurable: true })
      wrapEl.style.paddingLeft = '12px'
      wrapEl.style.paddingRight = '12px'
      ro.cb?.([{ target: wrapEl }])
      await nextTick()
      expect(w.find('span.w-10').text()).toBe('47%')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('打印 HTML 与屏幕分页共用同一组切片', async () => {
    const ro = stubResizeObserver()
    try {
      const data = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
      const w = mount(ResumePreview, { props: { data: data.value } })
      const source = w.find('[data-testid="preview-source"]').element
      Object.defineProperty(source, 'offsetHeight', { value: 2500, configurable: true })
      ro.cb?.([{ target: source }])
      await nextTick()
      await w.find('button[aria-label="切换预览模式"]').trigger('click')

      const pageCount = w.findAll('[data-testid="preview-page"]').length
      const html = (w.vm as any).getPrintHtml() as string
      expect((html.match(/class="print-page"/g) || []).length).toBe(pageCount)
      expect(html).toContain('translateY(-990px)')
      expect(html).toContain('translateY(-1980px)')
      expect(html).toContain('break-after:auto')
      expect(html).toContain('resume-doc')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('切点细化到文本行，页尾只留一行空白而不是整块挪走', async () => {
    const ro = stubResizeObserver()
    try {
      const data = ref(
        normalizeResume({
          name: 'A',
          experience: [
            { unit: '公司一', subtitle: '岗位', period: '', bullets: ['做了些事'] },
            { unit: '公司二', subtitle: '岗位', period: '', bullets: ['做了些事'] },
          ],
        }),
      )
      const w = mount(ResumePreview, { props: { data: data.value } })
      // 让自适应缩放为 1，使 rect 坐标与未缩放的打印坐标一致
      Object.defineProperty(w.element, 'clientWidth', { value: 1000, configurable: true })
      ro.cb?.([{ target: w.element }])
      const source = w.find('[data-testid="preview-source"]').element
      Object.defineProperty(source, 'offsetHeight', { value: 1420, configurable: true }) // 内容 1300

      // 整个 section 是 100~1300 的大块；按文本行拆后，切点能推到 960（离页底仅 40px）
      const doc = w.find('.resume-doc').element
      const lines = new Map<Element, [number, number]>()
      const plan: Array<{ sel: string; rects: Array<[number, number]> }> = [
        { sel: '.r-name', rects: [[0, 100]] },
        { sel: '.r-section-h', rects: [[100, 40]] },
        {
          sel: '.r-entry-title',
          rects: [
            [140, 30],
            [900, 30],
          ],
        },
        {
          sel: '.r-meta-center .r-entry-meta-value',
          rects: [
            [170, 30],
            [930, 30],
          ],
        },
        {
          sel: '.r-entry-body li > span',
          rects: [
            [200, 700],
            [960, 340],
          ],
        },
      ]
      for (const { sel, rects } of plan) {
        Array.from(doc.querySelectorAll(sel)).forEach((el, i) => {
          if (rects[i]) lines.set(el, rects[i])
        })
      }
      expect(lines.size).toBe(8)
      mockLineLayout(doc, lines)
      ro.cb?.([{ target: source }])
      await nextTick()

      const html = (w.vm as any).getPrintHtml() as string
      // 若仍按整块 section 分页，切点会退到 100，第一页几乎全白
      expect(html).toContain('translateY(-960px)')
      expect(html).not.toContain('translateY(-100px)')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('长段落按文本行拆分，切点落在段落内部而非整段挪走', async () => {
    const ro = stubResizeObserver()
    let rangeSpy: { mockRestore: () => void } | null = null
    try {
      const data = ref(
        normalizeResume({ name: 'A', summary: '很长的自我评价', skills: ['一', '二', '三'] }),
      )
      const w = mount(ResumePreview, { props: { data: data.value } })
      Object.defineProperty(w.element, 'clientWidth', { value: 1000, configurable: true })
      ro.cb?.([{ target: w.element }])
      const source = w.find('[data-testid="preview-source"]').element
      Object.defineProperty(source, 'offsetHeight', { value: 1420, configurable: true }) // 内容 1300

      const doc = w.find('.resume-doc').element
      const lines = new Map<Element, [number, number]>()
      lines.set(doc.querySelector('.r-name')!, [0, 900])
      const summary = doc.querySelector('.r-summary span')!
      lines.set(summary, [900, 120]) // 5 行、跨过 1000 页高
      lines.set(doc.querySelector('.r-section-h')!, [1020, 40])
      const skillRects: Array<[number, number]> = [
        [1060, 70],
        [1130, 70],
        [1200, 100],
      ]
      Array.from(doc.querySelectorAll('.section-skills li > span')).forEach((el, i) => {
        const rect = skillRects[i]
        if (rect) lines.set(el, rect)
      })
      mockLineLayout(doc, lines)

      // 模拟浏览器 Range.getClientRects()：只有长段落返回逐行矩形
      const rowRects = [900, 924, 948, 972, 996].map((top) => ({
        top,
        bottom: top + 24,
        height: 24,
      }))
      const fakeRange = {
        el: null as Element | null,
        selectNodeContents(el: Element) {
          this.el = el
        },
        getClientRects() {
          return this.el === summary ? rowRects : []
        },
      }
      rangeSpy = vi
        .spyOn(document, 'createRange')
        .mockImplementation(() => fakeRange as unknown as Range)
      ro.cb?.([{ target: source }])
      await nextTick()

      const html = (w.vm as any).getPrintHtml() as string
      // 未拆行时会退到 900（留 90px 空白）；按行拆后可一直填到 972
      expect(html).toContain('translateY(-972px)')
      expect(html).not.toContain('translateY(-900px)')
      w.unmount()
    } finally {
      rangeSpy?.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('打印 HTML 保留信息链接的 href，供 PDF 生成可点击注释', async () => {
    stubResizeObserver()
    try {
      const data = ref(
        normalizeResume({
          name: 'A',
          infos: [
            {
              label: '邮箱',
              value: 'a@b.com',
              kind: 'link',
              href: 'mailto:a@b.com',
            },
          ],
        }),
      )
      const w = mount(ResumePreview, { props: { data: data.value } })
      const html = (w.vm as any).getPrintHtml() as string
      expect(html).toContain('href="mailto:a@b.com"')
      expect(html).toContain('r-info')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('预览不可测量时退回完整文档，避免内容被裁掉', async () => {
    stubResizeObserver()
    try {
      const w = mount(ResumePreview, { props: { data: normalizeResume({ name: 'A' }) } })
      const html = (w.vm as any).getPrintHtml() as string
      expect(html).toContain('resume-doc')
      expect(html).not.toContain('print-page')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('预览区块高亮（挂在容器本身）', () => {
  it('悬停给区块容器加临时类，鼠标移开后清除', async () => {
    stubResizeObserver()
    try {
      const data = normalizeResume({ name: 'A', skills: ['Vue'] })
      const w = mount(ResumePreview, { props: { data } })
      const section = w.find('.r-section')
      expect(section.attributes('data-section-id')).toBeTruthy()
      section.element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
      expect(section.classes()).toContain('r-hot')
      expect(w.findAll('.r-hot')).toHaveLength(1)
      await w.find('.preview-wrap').trigger('mouseleave')
      expect(w.findAll('.r-hot')).toHaveLength(0)
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('点击区块 / 头部切换到对应编辑面板', async () => {
    stubResizeObserver()
    try {
      const data = normalizeResume({ name: 'A', skills: ['Vue'] })
      const w = mount(ResumePreview, { props: { data } })
      await w.find('.section-skills').trigger('click')
      expect(w.emitted('select')?.[0]).toEqual(['skills'])
      await w.find('.r-header').trigger('click')
      expect(w.emitted('select')?.[1]).toEqual(['basics'])
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('悬停块时块与所属区块同时高亮，移开后一起清除', async () => {
    stubResizeObserver()
    try {
      const data = normalizeResume({ name: 'A', skills: ['Vue'] })
      const w = mount(ResumePreview, { props: { data } })
      const section = w.find('.r-section')
      const block = w.find('[data-block-id]')
      block.element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
      expect(block.classes()).toContain('r-block-hot')
      expect(section.classes()).toContain('r-hot')
      expect(w.findAll('.r-block-hot')).toHaveLength(1)
      expect(w.findAll('.r-hot')).toHaveLength(1)
      section.element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
      expect(block.classes()).not.toContain('r-block-hot')
      expect(section.classes()).toContain('r-hot')
      await w.find('.preview-wrap').trigger('mouseleave')
      expect(w.findAll('.r-block-hot')).toHaveLength(0)
      expect(w.findAll('.r-hot')).toHaveLength(0)
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('悬停高亮色从简历配置读取，改色后写回当前简历', async () => {
    stubResizeObserver()
    const w = mount(ResumePreview, {
      props: {
        data: normalizeResume({
          name: 'A',
          skills: ['Vue'],
          theme: { hoverColors: { section: '#ff0000', block: '#00ff00' } },
        }),
      },
      attachTo: document.body,
    })
    const wrapEl = w.find('.preview-wrap').element as HTMLElement
    expect(wrapEl.style.getPropertyValue('--hover-section')).toBe('#ff0000')
    expect(wrapEl.style.getPropertyValue('--hover-block')).toBe('#00ff00')
    expect(w.find('.resume-doc').attributes('style') ?? '').not.toContain('--hover-section')

    ;(w.find('button[aria-label="悬停高亮颜色"]').element as HTMLElement).click()
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"][data-open]')).toBeTruthy()
    })
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement>(
        '[data-slot="popover-content"][data-open] input[type="color"]',
      ),
    )
    expect(inputs).toHaveLength(2)
    inputs[0].value = '#123456'
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    const colorEvents = w.emitted('hoverColors')!
    expect(colorEvents[colorEvents.length - 1][0]).toEqual({
      section: '#123456',
      block: '#00ff00',
    })

    const reset = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="popover-content"][data-open] button',
      ),
    ).find((b) => b.textContent?.includes('恢复默认'))!
    reset.click()
    await nextTick()
    const resetEvents = w.emitted('hoverColors')!
    expect(resetEvents[resetEvents.length - 1][0]).toEqual({
      section: '#9ca3af',
      block: '#93c5fd',
    })
    w.unmount()
  })

  it('空块不再显示占位文案，空区块仍保留标题', async () => {
    stubResizeObserver()
    try {
      const data = normalizeResume({
        name: 'A',
        sections: [
          {
            id: 'mix',
            title: '混合',
            hidden: false,
            blocks: [
              { id: 't', kind: 'text', lines: [''] },
              { id: 'e', kind: 'entry', unit: '', subtitle: '', period: '', lines: [] },
            ],
          },
          { id: 'blank', title: '空区块', hidden: false, blocks: [] },
        ],
      })
      const w = mount(ResumePreview, { props: { data } })
      expect(w.find('.section-mix .r-section-h').text()).toBe('混合')
      expect(w.find('.section-mix [data-block-id="t"]').classes()).toContain('r-empty-block')
      expect(w.find('.section-mix [data-block-id="e"]').classes()).toContain('r-empty-block')
      expect(w.find('.section-mix [data-placeholder]').exists()).toBe(false)
      expect(w.find('.section-mix .r-lines-empty').exists()).toBe(false)
      expect(w.find('.section-blank .r-section-h').text()).toBe('空区块')
      expect(w.find('.section-blank').classes()).toContain('r-section-empty')
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('清空右侧位置后不再显示占位文案，点击定位到右栏对应块', async () => {
    stubResizeObserver()
    try {
      const data = ref(
        normalizeResume({ name: 'A', education: [{ unit: '某大学', metaRight: '2027届' }] }),
      )
      const w = mount(ResumePreview, { props: { data: data.value } })
      const block = data.value.sections.find((s) => s.id === 'education')!.blocks[0] as any
      block.metaRight = ''
      await nextTick()
      const empty = w.find('.section-education .r-meta-right .r-entry-meta-value')
      expect(empty.attributes('data-edit')).toBe(`sections.education.blocks.${block.id}.metaRight`)
      expect(empty.classes()).toContain('r-empty-value')
      expect(empty.attributes('data-placeholder')).toBeUndefined()
      await empty.trigger('click')
      expect(w.emitted('select')?.[0]).toEqual(['education', block.id])
      expect(w.find('.r-inline-edit').exists()).toBe(false)
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('点击块时把块 id 一起交给编辑面板', async () => {
    stubResizeObserver()
    try {
      const data = normalizeResume({ name: 'A', experience: [{ unit: 'X' }] })
      const w = mount(ResumePreview, { props: { data } })
      const block = w.find('.section-experience [data-block-id]')
      await block.trigger('click')
      expect(w.emitted('select')?.[0]).toEqual(['experience', block.attributes('data-block-id')])
      w.unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('文本块按 Markdown 列表标记渲染，普通行不带圆点', () => {
    const w = mount(SectionBlock, {
      props: {
        section: {
          id: 'skills',
          title: '专业技能',
          hidden: false,
          blocks: [
            { id: 'b', kind: 'text', lines: ['- 技能1', '  - 技能1.1', '技能2', '* 技能3'] },
          ],
        } as any,
      },
    })
    const items = w.findAll('li')
    expect(items).toHaveLength(3)
    expect(w.find('ul ul > li').text()).toBe('技能1.1')
    expect(items[1].text()).toBe('技能1.1')
    expect(w.findAll('.r-text-line')).toHaveLength(1)
    expect(w.find('.r-text-line').text()).toBe('技能2')
    w.unmount()
  })

  it('有序列表渲染为 ol，按首项数字起始且后续自动编号', () => {
    const w = mount(SectionBlock, {
      props: {
        section: {
          id: 'skills',
          title: '专业技能',
          hidden: false,
          blocks: [
            {
              id: 'b',
              kind: 'text',
              lines: ['3. 第一项', '8. 第二项', '9) 括号项', '普通文本', '- 无序项'],
            },
          ],
        } as any,
      },
    })
    const ol = w.find('ol')
    expect(ol.exists()).toBe(true)
    expect(ol.attributes('start')).toBe('3')
    const items = ol.findAll('li')
    expect(items).toHaveLength(3)
    expect(items.map((i) => i.text())).toEqual(['第一项', '第二项', '括号项'])
    expect(w.find('ul').findAll('li')).toHaveLength(1)
    expect(w.find('ul li').text()).toBe('无序项')
    expect(w.findAll('.r-text-line')).toHaveLength(1)
    expect(w.find('.r-text-line').text()).toBe('普通文本')
    w.unmount()
  })

  it('列表项内的粗体仍渲染 strong', () => {
    const w = mount(SectionBlock, {
      props: {
        section: {
          id: 'skills',
          title: '专业技能',
          hidden: false,
          blocks: [{ id: 'b', kind: 'text', lines: ['1. **Vue** 熟练', '- **Node** 了解'] }],
        } as any,
      },
    })
    expect(w.find('ol li').text()).toBe('Vue 熟练')
    expect(w.find('ol li strong').text()).toBe('Vue')
    expect(w.find('ul li strong').text()).toBe('Node')
    w.unmount()
  })

  it('空区块有占位高度标记，不再贴着下一区块', () => {
    const w = mount(SectionBlock, {
      props: { section: { id: 'custom', title: '求职意向', blocks: [] } },
    })
    expect(w.find('.r-section').classes()).toContain('r-section-empty')
    expect(w.find('.r-section').attributes('data-section-id')).toBe('custom')
    w.unmount()
  })
})

describe('EditorToolbar 文件名', () => {
  it('输入法组合中的回车不提交重命名', async () => {
    const rename = vi.fn(async () => true)
    const w = mount(EditorToolbar, {
      props: {
        fileName: '简历A',
        rename,
        statusText: '就绪',
        statusTone: 'ok' as const,
        canUndo: false,
        canRedo: false,
        canRevert: false,
      },
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
    const input = w.find('input[aria-label="简历文件名"]')
    await input.setValue('简历B')
    await input.trigger('keydown', { key: 'Enter', isComposing: true })
    expect(rename).not.toHaveBeenCalled()
    await input.trigger('keydown', { key: 'Enter', isComposing: false })
    expect(rename).toHaveBeenCalledWith('简历B')
    w.unmount()
  })

  it('重做按钮按 canRedo 启用并发出 redo', async () => {
    const mountToolbar = (canRedo: boolean) =>
      mount(EditorToolbar, {
        props: {
          fileName: '简历A',
          rename: vi.fn(async () => true),
          statusText: '就绪',
          statusTone: 'ok' as const,
          canUndo: true,
          canRedo,
          canRevert: false,
        },
        global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
      })
    const disabled = mountToolbar(false)
    const disabledButton = disabled.find('button[aria-label="重做"]')
    expect(disabledButton.attributes('disabled')).toBeDefined()
    disabled.unmount()

    const w = mountToolbar(true)
    const button = w.find('button[aria-label="重做"]')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(w.emitted('redo')).toHaveLength(1)
    w.unmount()
  })
})

describe('布局与样式面板', () => {
  const mountPanel = (theme: Record<string, unknown> = {}) => {
    const setTheme = vi.fn()
    const w = mount(StylePanel, {
      props: { data: normalizeResume({ name: 'A', theme }), editor: { setTheme } as any },
    })
    return { w, setTheme }
  }

  it('版式提供单栏/双栏两项，点击双栏写回 layout', async () => {
    const { w, setTheme } = mountPanel()
    const buttons = w.find('[aria-label="版式"]').findAll('button')
    expect(buttons).toHaveLength(2)
    await buttons[1].trigger('click')
    expect(setTheme).toHaveBeenCalledWith({ layout: 'columns' })
    w.unmount()
  })

  it('区块标题样式下拉写回 sectionHeadingStyle', async () => {
    const { w, setTheme } = mountPanel()
    await w.find('#style-heading-style').setValue('band')
    expect(setTheme).toHaveBeenCalledWith({ sectionHeadingStyle: 'band' })
    w.unmount()
  })

  it('区块标题对齐切换写回 sectionHeadingAlign', async () => {
    const { w, setTheme } = mountPanel()
    const buttons = w.find('[aria-label="区块标题对齐"]').findAll('button')
    expect(buttons).toHaveLength(2)
    await buttons[1].trigger('click')
    expect(setTheme).toHaveBeenCalledWith({ sectionHeadingAlign: 'center' })
    w.unmount()
  })

  it('分组标题是折叠触发器，可收起与展开', async () => {
    const { w } = mountPanel()
    const trigger = w.findAll('button').find((b) => b.text().trim() === '区块标题')!
    expect(trigger.attributes('aria-expanded')).toBe('true')
    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    w.unmount()
  })
})

describe('跨简历复制', () => {
  it('块复制到另一份简历时重建 id，且可撤销', () => {
    const a = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const b = ref(normalizeResume({ name: 'B' }))
    const ea = useResumeEditor(a, { name: () => 'A' })
    const eb = useResumeEditor(b, { name: () => 'B' })
    const source = a.value.sections.find((s) => s.id === 'skills')!.blocks[0]
    expect(ea.copyBlock('skills', source.id)).toBe(true)

    const pastedId = eb.pasteBlock('skills')!
    const target = b.value.sections.find((s) => s.id === 'skills')!
    const pasted = target.blocks[target.blocks.length - 1]
    expect(pasted.id).toBe(pastedId)
    expect(pasted.id).not.toBe(source.id)
    expect(pasted).toMatchObject({ kind: 'text', lines: ['Vue'] })

    eb.undo()
    expect(b.value.sections.find((s) => s.id === 'skills')!.blocks).toHaveLength(1)
  })

  it('区块复制后标题自动去重，块 id 全部重建', () => {
    const a = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const b = ref(normalizeResume({ name: 'B' }))
    const ea = useResumeEditor(a)
    const eb = useResumeEditor(b)
    const source = a.value.sections.find((s) => s.id === 'skills')!
    expect(ea.copySection('skills')).toBe(true)

    const pastedId = eb.pasteSection()!
    const pasted = b.value.sections.find((s) => s.id === pastedId)!
    expect(pasted.title).toBe('专业技能 2')
    expect(pasted.blocks).toHaveLength(1)
    expect(pasted.blocks[0].id).not.toBe(source.blocks[0].id)
    expect(pasted.blocks[0]).toMatchObject({ kind: 'text', lines: ['Vue'] })

    eb.undo()
    expect(b.value.sections.some((s) => s.id === pastedId)).toBe(false)
  })

  it('块操作区提供复制，添加块菜单出现带来源的粘贴项', async () => {
    const a = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const b = ref(normalizeResume({ name: 'B' }))
    const ea = useResumeEditor(a, { name: () => '简历A' })
    const eb = useResumeEditor(b, { name: () => '简历B' })
    const source = a.value.sections.find((s) => s.id === 'skills')!.blocks[0]
    ea.copyBlock('skills', source.id)

    const w = mount(SectionForm, {
      props: { data: b.value, sectionId: 'skills', editor: eb },
      attachTo: document.body,
    })
    expect(w.find('button[aria-label="复制块"]').exists()).toBe(true)
    await openAddPicker(w)
    const option = addOption('粘贴块：文本块（来自 简历A）')
    expect(option).toBeTruthy()
    option!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(b.value.sections.find((s) => s.id === 'skills')!.blocks).toHaveLength(2)
    w.unmount()
  })

  it('区块列表提供复制，添加区块菜单可粘贴并选中新区块', async () => {
    const a = ref(normalizeResume({ name: 'A', skills: ['Vue'] }))
    const b = ref(normalizeResume({ name: 'B' }))
    const ea = useResumeEditor(a)
    const eb = useResumeEditor(b)
    ea.copySection('skills')

    const w = mount(OutlinePanel, {
      props: { data: b.value, editor: eb, active: 'basics' },
      attachTo: document.body,
    })
    expect(w.find('button[aria-label="复制 专业技能"]').exists()).toBe(true)
    await openAddPicker(w)
    const option = addOption('粘贴区块：专业技能（1 个块）')
    expect(option).toBeTruthy()
    option!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    const pasted = b.value.sections.find((s) => s.title === '专业技能 2')!
    expect(pasted).toBeTruthy()
    const selects = w.emitted('select') ?? []
    expect(selects[selects.length - 1]).toEqual([pasted.id])
    w.unmount()
  })
})

describe('Markdown 工具条', () => {
  const mountEditor = (value: string) =>
    mount(MarkdownEditor, { props: { modelValue: value, placeholder: '正文' } })
  const lastValue = (w: any) => {
    const events = w.emitted('update:modelValue') ?? []
    return events[events.length - 1]?.[0]
  }

  it('工具条是带名称的 toolbar，按钮都有无障碍名称', () => {
    const w = mountEditor('hello')
    const toolbar = w.find('[role="toolbar"]')
    expect(toolbar.exists()).toBe(true)
    expect(toolbar.attributes('aria-label')).toBe('格式')
    for (const label of ['加粗', '插入链接', '列表项']) {
      expect(w.find(`button[aria-label="${label}"]`).exists()).toBe(true)
    }
    w.unmount()
  })

  it('选中文字点加粗，写入语法而不改其它内容', async () => {
    const w = mountEditor('hello world')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(0, 5)
    await w.find('button[aria-label="加粗"]').trigger('click')
    expect(lastValue(w)).toBe('**hello** world')
    w.unmount()
  })

  it('没有选中文字时，不管点按钮还是按 Ctrl+B 都不改动内容', async () => {
    const w = mountEditor('hello world')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(5, 5)
    await w.find('button[aria-label="加粗"]').trigger('click')
    await w.find('textarea').trigger('keydown', { key: 'b', ctrlKey: true })
    expect(w.emitted('update:modelValue')).toBeUndefined()
    w.unmount()
  })

  it('工具条在输入框上方', () => {
    const w = mountEditor('hello')
    expect(w.element.firstElementChild?.querySelector('button[aria-label="加粗"]')).toBeTruthy()
    expect(w.find('textarea').exists()).toBe(true)
    w.unmount()
  })

  it('格式化后 Ctrl+Z 回到格式化前的文本', async () => {
    const w = mountEditor('hello world')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(0, 5)
    await w.find('button[aria-label="加粗"]').trigger('click')
    expect(lastValue(w)).toBe('**hello** world')
    await w.find('textarea').trigger('keydown', { key: 'z', ctrlKey: true })
    expect(lastValue(w)).toBe('hello world')
    w.unmount()
  })

  it('手动输入后清空格式化撤销栈', async () => {
    const w = mountEditor('hello world')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(0, 5)
    await w.find('button[aria-label="加粗"]').trigger('click')
    await w.find('textarea').setValue('手动改写')
    await w.find('textarea').trigger('keydown', { key: 'z', ctrlKey: true })
    expect(lastValue(w)).toBe('手动改写')
    w.unmount()
  })

  it('Ctrl+B 加粗，选中已加粗内容再按一次取消', async () => {
    const w = mountEditor('hello world')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(0, 5)
    await w.find('textarea').trigger('keydown', { key: 'b', ctrlKey: true })
    expect(lastValue(w)).toBe('**hello** world')
    await nextTick()
    ta.setSelectionRange(0, 9)
    await w.find('textarea').trigger('keydown', { key: 'b', ctrlKey: true })
    expect(lastValue(w)).toBe('hello world')
    w.unmount()
  })

  it('Ctrl+K 插入链接', async () => {
    const w = mountEditor('文档')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(0, 2)
    await w.find('textarea').trigger('keydown', { key: 'k', ctrlKey: true })
    expect(lastValue(w)).toBe('[文档](https://)')
    w.unmount()
  })

  it('无选区时插入链接，并把光标放在网址占位上', async () => {
    const w = mountEditor('总结')
    await w.find('button[aria-label="插入链接"]').trigger('click')
    expect(lastValue(w)).toBe('总结[链接文字](https://)')
    w.unmount()
  })

  it('列表按钮切换当前行的列表前缀', async () => {
    const w = mountEditor('第一点\n第二点')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(3, 3)
    await w.find('button[aria-label="列表项"]').trigger('click')
    expect(lastValue(w)).toBe('- 第一点\n第二点')
    await w.find('button[aria-label="列表项"]').trigger('click')
    expect(lastValue(w)).toBe('第一点\n第二点')
    w.unmount()
  })

  it('行首短横线后按空格会补出列表前缀', async () => {
    const w = mountEditor('-')
    const ta = w.find('textarea').element as HTMLTextAreaElement
    ta.setSelectionRange(1, 1)
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    ta.dispatchEvent(event)
    await nextTick()
    expect(event.defaultPrevented).toBe(true)
    expect(lastValue(w)).toBe('- ')
    w.unmount()
  })
})
