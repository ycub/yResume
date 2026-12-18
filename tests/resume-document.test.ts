import { describe, expect, it, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import ResumeDocument from '../src/components/resume/ResumeDocument.vue'
import InfoList from '../src/components/resume/parts/InfoList.vue'
import { normalizeResume, type ResumeData } from '../src/lib/resume-model'

vi.mock('@ui-sdk/vue/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const blocksOf = (d: ResumeData, id: string) => d.sections.find((s) => s.id === id)?.blocks ?? []

const base = normalizeResume({
  name: '张三',
  role: '前端开发工程师',
  summary: '**核心**总结',
  skills: ['Vue 3'],
  honors: ['省二等奖'],
  education: [{ unit: '示例大学', period: '2027 届', bullets: [] }],
  experience: [{ unit: '某公司', bullets: ['负责 **A** 模块'] }],
  projects: [{ name: '简历生成器', stack: 'Nuxt', bullets: ['实现 X'] }],
  hiddenSections: ['honors'],
})

describe('区块标题', () => {
  it('标题带编辑路径，与预览其它字段一致', () => {
    const d = normalizeResume({ name: 'A', skills: ['Vue'] })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.section-skills .r-section-h').attributes('data-edit')).toBe(
      'sections.skills.title',
    )
  })
})

describe('条目位置', () => {
  const positioned = () =>
    normalizeResume({
      sections: [
        {
          id: 'custom',
          title: '自定义',
          hidden: false,
          blocks: [
            {
              id: 'b',
              kind: 'entry',
              unit: '单位',
              metaCenter: '中间',
              metaRight: '右侧',
              metaBelow: '下方',
            },
          ],
        },
      ],
    })

  it('内容只按所在位置渲染', () => {
    const w = mount(ResumeDocument, { props: { data: positioned() } })
    expect(w.find('.r-meta-center .r-entry-meta-value').text()).toBe('中间')
    expect(w.find('.r-meta-right .r-entry-meta-value').text()).toBe('右侧')
    expect(w.find('.r-meta-below .r-entry-meta-value').text()).toBe('下方')
    expect(w.find('.r-entry-header').classes()).toContain('r-has-center')
    expect(w.find('.r-entry-header').classes()).toContain('r-has-below')
  })

  it('旧副标题与时间按原位置迁移到新字段', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'custom',
          title: '自定义',
          hidden: false,
          entryLayout: { subtitlePosition: 'center', datePosition: 'below' },
          blocks: [{ id: 'b', kind: 'entry', unit: '单位', subtitle: '副标题', period: '时间' }],
        },
      ],
    })
    const block = blocksOf(d, 'custom')[0] as any
    expect(block.metaCenter).toBe('副标题')
    expect(block.metaRight).toBe('')
    expect(block.metaBelow).toBe('时间')
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.r-meta-center .r-entry-meta-value').text()).toBe('副标题')
    expect(w.find('.r-meta-below .r-entry-meta-value').text()).toBe('时间')
  })

  it('旧数据落在同一位置时合并为一段内容', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'custom',
          title: '自定义',
          hidden: false,
          entryLayout: { subtitlePosition: 'center', datePosition: 'center' },
          blocks: [{ id: 'b', kind: 'entry', unit: '单位', subtitle: '副标题', period: '时间' }],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(
      w
        .find('.r-meta-center')
        .findAll('p')
        .map((n) => n.text()),
    ).toEqual(['副标题 / 时间'])
  })
})

describe('头部照片', () => {
  it('三种文字对齐都显示照片，只是位置与对齐不同', () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const headerClass = (style: 'left' | 'center' | 'right') =>
      mount(ResumeDocument, {
        props: { data: normalizeResume({ name: 'A', photo, theme: { headerStyle: style } }) },
      })

    const left = headerClass('left')
    expect(left.find('img.r-photo').attributes('src')).toBe(photo)
    expect(left.find('.r-header').classes()).toContain('r-has-photo')
    expect(left.find('.resume-doc').classes()).toContain('tpl-left-header')

    const center = headerClass('center')
    expect(center.find('img.r-photo').attributes('src')).toBe(photo)
    expect(center.find('.r-header').classes()).toContain('r-has-photo')
    expect(center.find('.resume-doc').classes()).toContain('tpl-classic')

    const right = headerClass('right')
    expect(right.find('img.r-photo').attributes('src')).toBe(photo)
    expect(right.find('.r-header').classes()).toContain('r-has-photo')
    expect(right.find('.resume-doc').classes()).toContain('tpl-right-header')

    const withoutPhoto = mount(ResumeDocument, { props: { data: normalizeResume({ name: 'A' }) } })
    expect(withoutPhoto.find('.r-photo').exists()).toBe(false)
  })

  it('照片位置与信息排列可独立组合，与文字对齐互不影响', () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const doc = (theme: Record<string, unknown>) =>
      mount(ResumeDocument, {
        props: { data: normalizeResume({ name: 'A', photo, theme }) },
      })

    // 文字左对齐 + 照片在右 + 信息双列
    const mixed = doc({ headerStyle: 'left', headerPhoto: 'right', headerInfoLayout: 'columns' })
    const root = mixed.find('.resume-doc').classes()
    expect(root).toContain('tpl-left-header')
    expect(root).toContain('photo-right')
    expect(root).toContain('info-columns')

    // 文字居中 + 照片在左 + 信息单行
    const another = doc({ headerStyle: 'center', headerPhoto: 'left' })
    const anotherRoot = another.find('.resume-doc').classes()
    expect(anotherRoot).toContain('tpl-classic')
    expect(anotherRoot).toContain('photo-left')
    expect(anotherRoot).toContain('info-inline')

    // 旧数据只写 headerStyle 时，照片位置按原耦合关系推导
    const legacy = doc({ headerStyle: 'center' })
    expect(legacy.find('.resume-doc').classes()).toContain('photo-top')
  })
})

describe('空字段', () => {
  it('清空后的字段仍带编辑路径，导出节点标记为隐藏且无占位文案', () => {
    const d = normalizeResume({
      name: 'A',
      role: '',
      summary: '',
      education: [{ unit: '某大学', subtitle: '', period: '' }],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.r-role').attributes('data-edit')).toBe('role')
    expect(w.find('.r-summary [data-edit]').attributes('data-edit')).toBe('summary')
    expect(
      w.find('.section-education .r-meta-center .r-entry-meta-value').attributes('data-edit'),
    ).toBeTruthy()
    expect(
      w.find('.section-education .r-meta-right .r-entry-meta-value').attributes('data-edit'),
    ).toBeTruthy()
    for (const sel of [
      '.r-role',
      '.r-summary',
      '.r-summary [data-edit]',
      '.section-education .r-meta-center .r-entry-meta-value',
      '.section-education .r-meta-right .r-entry-meta-value',
    ]) {
      expect(w.find(sel).classes()).toContain('r-empty-value')
    }
    expect(w.find('[data-placeholder]').exists()).toBe(false)
  })
})

describe('右侧位置内容', () => {
  it('写了右侧内容时显示在标题行右侧', () => {
    const d = normalizeResume({ projects: [{ name: 'P', metaRight: '2024-01 ~ 2024-06' }] })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.r-meta-right .r-entry-meta-value:not(.r-empty-value)').exists()).toBe(true)
    expect(w.text()).toContain('2024-01 ~ 2024-06')
  })

  it('单段内容原样显示，不做拼接', () => {
    const d = normalizeResume({ education: [{ unit: '示例大学', metaRight: '2027届' }] })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.r-meta-right .r-entry-meta-value').text()).toBe('2027届')
  })

  it('旧数据里的 showDates=false 不再隐藏右侧内容', () => {
    const d = normalizeResume({ projects: [{ name: 'P', period: '2024-01 ~ 2024-06' }] })
    d.theme = { ...d.theme, showDates: false } as typeof d.theme
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.text()).toContain('2024-01 ~ 2024-06')
  })

  it('这个位置可以写非时间说明，留空的条目整个不占位', () => {
    const d = normalizeResume({
      projects: [{ name: '有说明', metaRight: '大三上' }, { name: '没写' }],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const values = w.findAll('.r-meta-right .r-entry-meta-value:not(.r-empty-value)')
    expect(values).toHaveLength(1)
    expect(values[0].text()).toBe('大三上')
  })

  it('旧数据的 start / end 迁移到右侧位置', () => {
    const d = normalizeResume({
      experience: [{ unit: '某公司', start: '2024-01', end: '2024-06' }],
      projects: [{ name: 'P', start: '2025 春' }],
    })
    const exp: any = blocksOf(d, 'experience')[0]
    const proj: any = blocksOf(d, 'projects')[0]
    expect(exp.metaRight).toBe('2024-01 ~ 2024-06')
    expect(proj.metaRight).toBe('2025 春')
    expect(exp).not.toHaveProperty('start')
    expect(exp).not.toHaveProperty('end')
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.text()).toContain('2024-01 ~ 2024-06')
  })

  it('下方内容由字段决定，经历与项目共用同一套规则', () => {
    const d = normalizeResume({
      experience: [{ unit: '某公司', metaBelow: '负责核心模块' }],
      projects: [{ name: 'P', metaBelow: '独立开发' }],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(
      w.findAll('.r-meta-below .r-entry-meta-value:not(.r-empty-value)').map((n) => n.text()),
    ).toEqual(['负责核心模块', '独立开发'])
    expect(w.findAll('.r-meta-right .r-entry-meta-value:not(.r-empty-value)')).toHaveLength(0)
  })
})

describe('条目正文与文本块同一套 Markdown', () => {
  it('旧要点迁移成 - 列表行，渲染仍为圆点列表', () => {
    const d = normalizeResume({
      experience: [{ unit: '某公司', bullets: ['负责 **A** 模块', '做了 B'] }],
    })
    const block: any = blocksOf(d, 'experience')[0]
    expect(block.lines).toEqual(['- 负责 **A** 模块', '- 做了 B'])
    expect(block).not.toHaveProperty('bullets')
    const w = mount(ResumeDocument, { props: { data: d } })
    const items = w.findAll('.section-experience li')
    expect(items.map((n) => n.text())).toEqual(['负责 A 模块', '做了 B'])
    expect(w.find('.section-experience li strong').text()).toBe('A')
  })

  it('条目正文按标记渲染：- 成列表、缩进形成嵌套列表、普通行不带圆点', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'exp',
          title: '实习经历',
          hidden: false,
          blocks: [
            {
              id: 'e1',
              kind: 'entry',
              unit: '某公司',
              subtitle: '',
              period: '',
              lines: ['- 技能1', '  - 技能1.1', '普通说明行'],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const list = w.find('.section-exp ul').element
    expect(list.children).toHaveLength(1)
    expect(list.querySelector('ul')?.textContent).toBe('技能1.1')
    expect(w.findAll('.section-exp li')).toHaveLength(2)
    expect(w.find('.section-exp .r-text-line').text()).toBe('普通说明行')
  })

  it('正文支持 Markdown 行内链接与可选 title', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'exp',
          title: '实习经历',
          hidden: false,
          blocks: [
            {
              id: 'e1',
              kind: 'entry',
              unit: '某公司',
              subtitle: '',
              period: '',
              lines: ['- 见 [官网](https://example.com) 与 [文档](https://example.org "使用说明")'],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const links = w.findAll('.section-exp a.r-inline-link')
    expect(links).toHaveLength(2)
    expect(links[0].attributes('href')).toBe('https://example.com')
    expect(links[0].text()).toBe('官网')
    expect(links[0].attributes('target')).toBe('_blank')
    expect(links[1].attributes('href')).toBe('https://example.org')
    expect(links[1].attributes('title')).toBe('使用说明')
  })

  it('粗体与链接可互相嵌套', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'exp',
          title: '实习经历',
          hidden: false,
          blocks: [
            {
              id: 'e1',
              kind: 'entry',
              unit: '某公司',
              subtitle: '',
              period: '',
              lines: ['- **[官网](https://example.com)** 和 [**文档**](https://example.org)'],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const links = w.findAll('.section-exp a.r-inline-link')
    expect(links).toHaveLength(2)
    expect(links[0].find('strong').text()).toBe('官网')
    expect(links[1].find('strong').text()).toBe('文档')
  })

  it('不安全的链接协议不渲染成可点击链接', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'exp',
          title: '实习经历',
          hidden: false,
          blocks: [
            {
              id: 'e1',
              kind: 'entry',
              unit: '某公司',
              subtitle: '',
              period: '',
              lines: ['- [点我](javascript:alert) 与 [域名](example.com)'],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const links = w.findAll('.section-exp a.r-inline-link')
    expect(links).toHaveLength(1)
    expect(links[0].attributes('href')).toBe('https://example.com')
    expect(w.find('.section-exp li').text()).toContain('[点我](javascript:alert)')
  })

  it('条目正文整体是一个可编辑路径，与文本块一致', () => {
    const d = normalizeResume({
      experience: [{ unit: '某公司', bullets: ['做了事'] }],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const body = w.find('.section-experience .r-entry-body')
    expect(body.attributes('data-edit')).toBe(
      `sections.experience.blocks.${blocksOf(d, 'experience')[0].id}.lines`,
    )
    expect(w.findAll('.section-experience li[data-edit]')).toHaveLength(0)
  })
})

describe('项目块', () => {
  it('按条目块的标题行渲染名称、角色、时间与技术栈', () => {
    const d = normalizeResume({
      name: 'A',
      sections: [
        {
          id: 'p',
          title: '项目经历',
          hidden: false,
          blocks: [
            {
              id: 'b',
              kind: 'project',
              unit: 'XX 简历生成器',
              metaCenter: '独立开发',
              metaRight: '2025-03',
              metaBelow: 'Vue 3 + Vite',
              lines: ['- 实现实时预览'],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.section-p .r-entry-title').text()).toBe('XX 简历生成器')
    expect(w.find('.section-p .r-meta-center .r-entry-meta-value').text()).toBe('独立开发')
    expect(w.find('.section-p .r-meta-right .r-entry-meta-value').text()).toBe('2025-03')
    expect(w.find('.section-p .r-meta-below .r-entry-meta-value').text()).toBe('Vue 3 + Vite')
    expect(w.find('.section-p li').text()).toBe('实现实时预览')
  })
})

describe('旧项目块迁移为条目块', () => {
  it('名称/角色/时间映射到标题行，描述与技术栈折成正文行', () => {
    const d = normalizeResume({
      projects: [
        {
          name: 'XX 简历生成器',
          subtitle: '独立开发',
          period: '2025-03 ~ 2025-06',
          description: '一页式简历工具。',
          stack: 'Vue 3 / Vite',
          bullets: ['实现实时预览'],
        },
      ],
    })
    const proj: any = blocksOf(d, 'projects')[0]
    expect(proj).toMatchObject({
      kind: 'entry',
      unit: 'XX 简历生成器',
      metaBelow: '独立开发',
      metaRight: '2025-03 ~ 2025-06',
    })
    expect(proj).not.toHaveProperty('name')
    expect(proj).not.toHaveProperty('description')
    expect(proj).not.toHaveProperty('stack')
    expect(proj.lines).toEqual([
      '**项目描述：**',
      '一页式简历工具。',
      '**技术栈：**',
      'Vue 3 / Vite',
      '- 实现实时预览',
    ])
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.section-projects .r-entry-title').text()).toBe('XX 简历生成器')
    expect(w.find('.section-projects .r-meta-right .r-entry-meta-value').text()).toBe(
      '2025-03 ~ 2025-06',
    )
    expect(w.text()).toContain('项目描述：')
    expect(w.text()).toContain('Vue 3 / Vite')
    expect(w.find('.section-projects li').text()).toBe('实现实时预览')
  })
})

describe('自定义区块', () => {
  it('渲染自定义区块的标题与条目', () => {
    const d = normalizeResume({
      customSections: [{ id: 'c1', title: '开源贡献', items: ['star 了 yResume'] }],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.text()).toContain('开源贡献')
    expect(w.text()).toContain('star 了 yResume')
  })

  it('隐藏的自定义区块不渲染', () => {
    const d = normalizeResume({
      customSections: [{ id: 'c1', title: '开源贡献', items: ['star 了 yResume'] }],
      hiddenSections: ['c1'],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.text()).not.toContain('star 了 yResume')
  })

  it('条目型自定义区块按经历渲染（标题/条目/时间）', () => {
    const d = normalizeResume({
      customSections: [
        {
          id: 'c2',
          title: '竞赛经历',
          kind: 'entrylist',
          items: [
            {
              unit: 'XX 竞赛',
              subtitle: '省二',
              period: '2024-05 ~ 2024-06',
              bullets: ['获奖'],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.text()).toContain('竞赛经历')
    expect(w.text()).toContain('XX 竞赛')
    expect(w.text()).toContain('获奖')
    expect(w.find('.r-meta-right .r-entry-meta-value').exists()).toBe(true)
  })
})

describe('ResumeDocument (classic)', () => {
  it('渲染姓名与技能', () => {
    const w = mount(ResumeDocument, { props: { data: base } })
    expect(w.find('.r-name').text()).toBe('张三')
    expect(w.text()).toContain('Vue 3')
  })

  it('隐藏区块不出现', () => {
    const w = mount(ResumeDocument, { props: { data: base } })
    expect(w.text()).not.toContain('省二等奖')
  })

  it('安全加粗不产生脚本', () => {
    const d = normalizeResume({ name: 'A', summary: '**<script>x</script>**ok' })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.html()).not.toContain('<script>')
    expect(w.find('.r-summary strong').exists()).toBe(true)
  })

  it('空区块也渲染标题，方便编辑时立即看到新增结果', () => {
    const d = normalizeResume({ name: 'A', skills: ['Vue'], honors: [] })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.section-honors').exists()).toBe(true)
    expect(w.findAll('.r-section-h').map((h) => h.text())).toEqual([
      '专业技能',
      '教育经历',
      '荣誉奖项',
      '工作经历',
      '项目经历',
    ])
    // 没有内容的块不渲染本体
    expect(w.findAll('.section-honors li')).toHaveLength(0)
  })

  it('按 sectionOrder 顺序渲染标题', () => {
    const d = normalizeResume({
      name: 'A',
      sectionOrder: ['projects', 'skills'],
      skills: ['k'],
      projects: [{ name: 'p' }],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const headings = w.findAll('.r-section-h').map((h) => h.text())
    expect(headings[0]).toBe('项目经历')
    expect(headings[1]).toBe('专业技能')
  })
})

describe('版面与标题样式', () => {
  it('默认单栏，根节点带版面与标题样式类，内容原样保留', () => {
    const d = normalizeResume({ name: '张三', skills: ['Vue'] })
    const w = mount(ResumeDocument, { props: { data: d } })
    const root = w.find('.resume-doc')
    expect(root.classes()).toContain('layout-single')
    expect(root.classes()).toContain('heading-underline')
    expect(w.find('.r-name').text()).toBe('张三')
    expect(w.text()).toContain('Vue')
  })

  it('区块标题样式只换根节点 class', () => {
    const d = normalizeResume({ name: 'A', theme: { sectionHeadingStyle: 'band' } })
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.resume-doc').classes()).toContain('heading-band')
  })

  it('标题对齐/加粗写入根节点 CSS 变量', () => {
    const d = normalizeResume({
      name: 'A',
      theme: { sectionHeadingAlign: 'center', sectionHeadingBold: false },
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const style = w.find('.resume-doc').attributes('style') || ''
    expect(style).toContain('--doc-heading-align: center')
    expect(style).toContain('--doc-heading-weight: 400')
  })

  it('双栏按区块分栏渲染到左右两列', () => {
    const d = normalizeResume({
      name: 'A',
      skills: ['Vue'],
      education: [{ unit: '某大学' }],
      experience: [{ unit: '某公司' }],
      theme: { stylePreset: 'columns' },
    })
    expect(d.theme.layout).toBe('columns')
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.resume-doc').classes()).toContain('layout-columns')
    const left = w.find('.r-col-left')
    const right = w.find('.r-col-right')
    expect(left.exists()).toBe(true)
    expect(right.exists()).toBe(true)
    expect(left.find('.r-header').exists()).toBe(true)
    expect(left.find('.section-education').exists()).toBe(true)
    expect(left.find('.section-skills').exists()).toBe(false)
    expect(right.find('.section-skills').exists()).toBe(true)
    expect(right.find('.section-experience').exists()).toBe(true)
  })

  it('旧数据的 sidebar 模板迁移后不再残留 template', () => {
    const d = normalizeResume({ name: 'A', template: 'sidebar', skills: ['Vue'] })
    expect(d).not.toHaveProperty('template')
    const w = mount(ResumeDocument, { props: { data: d } })
    expect(w.find('.tpl-sidebar').exists()).toBe(false)
    expect(w.find('.tpl-classic').exists()).toBe(true)
    expect(w.text()).toContain('Vue')
  })

  it('经典单栏按区块顺序渲染全部区块，空区块也出标题', () => {
    const d = normalizeResume({
      sectionOrder: ['education', 'skills'],
      education: [{ unit: '某大学' }],
      skills: ['Vue'],
      honors: [],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const titles = w.findAll('.r-section-h').map((n) => n.text())
    expect(titles).toEqual(['教育经历', '专业技能', '荣誉奖项', '工作经历', '项目经历'])
  })
})

describe('InfoList 链接与文本形式', () => {
  it('链接形式渲染 a[href]，地址无法成链时退化为纯文本 span', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          infos: [
            { label: '邮箱', value: 'a@b.com', kind: 'link', href: 'mailto:a@b.com' },
            { label: '微信', value: 'wx-demo', kind: 'link' },
          ],
        }),
      },
    })
    expect(w.find('a.r-info').attributes('href')).toBe('mailto:a@b.com')
    expect(w.find('button.r-info').exists()).toBe(false)
    expect(w.text()).toContain('wx-demo')
  })

  it('文本形式渲染纯文本 span', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          infos: [{ label: '所在城市', value: '广州', kind: 'text' }],
        }),
      },
    })
    expect(w.find('span.r-info').exists()).toBe(true)
    expect(w.find('a.r-info').exists()).toBe(false)
    expect(w.text()).toContain('所在城市：')
    expect(w.text()).toContain('广州')
  })

  it('链接形式 + 不复制：保留可跳转链接', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          infos: [
            { label: 'GitHub', value: 'ycub', kind: 'link', href: 'https://github.com/ycub' },
          ],
        }),
      },
    })
    expect(w.find('a.r-info').attributes('target')).toBe('_blank')
  })

  it('链接地址留空时用显示内容作为链接目标', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          infos: [{ label: '博客', value: 'https://a.com', kind: 'link' }],
        }),
      },
    })
    expect(w.find('a.r-info').attributes('href')).toBe('https://a.com')
  })

  it('裸邮箱自动补 mailto:，无法成链的显示内容不生成坏链接', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          infos: [
            { label: '邮箱', value: 'a@b.com', kind: 'link' },
            { label: '微信', value: 'wx-demo', kind: 'link' },
          ],
        }),
      },
    })
    expect(w.findAll('a.r-info')).toHaveLength(1)
    expect(w.find('a.r-info').attributes('href')).toBe('mailto:a@b.com')
    expect(w.text()).toContain('wx-demo')
  })

  it('总开关关闭后不显示信息名称', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          showInfoLabels: false,
          infos: [{ label: '电话', value: '123', kind: 'text' }],
        }),
      },
    })
    expect(w.find('.r-info-label').exists()).toBe(false)
    expect(w.text().trim()).toBe('123')
  })

  it('工作年限条目内容为 YYYY-MM 时展示换算后的年限', () => {
    const w = mount(InfoList, {
      props: {
        data: normalizeResume({
          infos: [
            { label: '城市', value: '广州', kind: 'text' },
            { label: '工作年限', value: '2024-07', kind: 'text' },
            { label: '状态', value: '在职', kind: 'text' },
          ],
        }),
      },
    })
    expect(w.findAll('.r-info-label').map((n) => n.text())).toEqual([
      '城市：',
      '工作年限：',
      '状态：',
    ])
    expect(w.text()).not.toContain('2024-07')
    expect(w.text()).toContain('年')
  })
})

describe('容器内的块混排', () => {
  it('文本块与条目块按容器里的顺序渲染', () => {
    const d = normalizeResume({
      name: 'A',
      sections: [
        {
          id: 'mix',
          title: '综合展示',
          hidden: false,
          blocks: [
            { id: 'b1', kind: 'text', lines: ['文本行'] },
            {
              id: 'b2',
              kind: 'entry',
              unit: '某公司',
              subtitle: '岗位',
              period: '2024',
              bullets: ['做了事'],
            },
            {
              id: 'b3',
              kind: 'entry',
              unit: '某项目',
              subtitle: '',
              period: '',
              lines: [],
            },
          ],
        },
      ],
    })
    const w = mount(ResumeDocument, { props: { data: d } })
    const html = w.html()
    expect(w.text()).toContain('综合展示')
    expect(w.text()).toContain('文本行')
    expect(w.text()).toContain('某公司')
    expect(w.text()).toContain('某项目')
    expect(html.indexOf('文本行')).toBeLessThan(html.indexOf('某公司'))
    expect(html.indexOf('某公司')).toBeLessThan(html.indexOf('某项目'))
  })
})
