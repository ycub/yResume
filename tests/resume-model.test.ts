import { describe, expect, it } from 'vite-plus/test'
import {
  DEFAULT_SECTION_IDS,
  DEFAULT_SECTION_TEMPLATES,
  SECTION_TEMPLATES,
  blockHasContent,
  createBlock,
  createSection,
  emptyResume,
  normalizeResume,
  orderedSections,
  sectionHasContent,
  sectionTitle,
  validateResume,
  visibleSections,
  workYears,
  visibleInfos,
  infoLinkTarget,
  normalizeInfoHref,
  countInvalidLinks,
  githubHandleOf,
  type ResumeData,
} from '../src/lib/resume-model'
import { DEFAULT_HOVER_COLORS } from '../src/lib/resume-theme'

const sectionOf = (d: ResumeData, id: string) => d.sections.find((s) => s.id === id)!
const blocksOf = (d: ResumeData, id: string) => sectionOf(d, id).blocks

describe('resume-model', () => {
  it('默认模板有五个且 id 唯一', () => {
    expect(DEFAULT_SECTION_TEMPLATES.map((t) => t.id)).toEqual([
      'skills',
      'education',
      'honors',
      'experience',
      'projects',
    ])
    const ids = SECTION_TEMPLATES.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('照片只接受压缩后的图片 data URL', () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    expect(emptyResume().photo).toBe('')
    expect(normalizeResume({ name: 'A', photo }).photo).toBe(photo)
    expect(normalizeResume({ name: 'A', photo: 'https://example.com/a.png' }).photo).toBe('')
    expect(normalizeResume({ name: 'A', photo: 'data:image/svg+xml;base64,PHN2Zz4=' }).photo).toBe(
      '',
    )
    expect(normalizeResume({ name: 'A', photo: 'javascript:alert(1)' }).photo).toBe('')
  })

  it('条目位置不再写入区块或主题配置', () => {
    for (const id of ['education', 'experience']) {
      const section = emptyResume().sections.find((s) => s.id === id)
      expect(section).not.toHaveProperty('entryLayout')
    }
    const d = normalizeResume({
      theme: { subtitlePosition: 'center', datePosition: 'below' },
      sections: [
        {
          id: 'custom',
          title: '自定义',
          hidden: false,
          blocks: [{ id: 'b', kind: 'entry', unit: 'A', lines: [] }],
        },
      ],
    })
    expect(d.sections[0]).not.toHaveProperty('entryLayout')
    expect(d.theme).not.toHaveProperty('subtitlePosition')
    expect(d.theme).not.toHaveProperty('datePosition')
  })

  it('normalizeResume 为旧数据补默认值，旧顶层字段不残留', () => {
    const d = normalizeResume({ name: '张三', skills: ['Vue'] })
    expect(d.name).toBe('张三')
    expect(d).not.toHaveProperty('template')
    expect(blocksOf(d, 'skills')[0]).toMatchObject({ kind: 'text', lines: ['Vue'] })
    expect(d.infos).toEqual([])
    expect(d.theme.showInfoLabels).toBe(true)
    expect(d.theme.hoverColors).toEqual(DEFAULT_HOVER_COLORS)
    expect(d.sections.map((s) => s.id)).toEqual(DEFAULT_SECTION_IDS)
    for (const k of ['skills', 'sectionOrder', 'hiddenSections', 'sectionTitles']) {
      expect(d).not.toHaveProperty(k)
    }
  })

  it('旧版 facts / contacts 迁移为统一信息列表', () => {
    const d = normalizeResume({
      name: 'A',
      facts: [{ label: '所在城市', value: '广州' }],
      contacts: [
        { label: '电话', value: '123' },
        { label: '邮箱', value: 'a@b.com', href: 'mailto:a@b.com' },
      ],
    })
    expect(d.infos).toEqual([
      { label: '所在城市', value: '广州', kind: 'text' },
      { label: '电话', value: '123', kind: 'text' },
      { label: '邮箱', value: 'a@b.com', kind: 'link' },
    ])
    expect((d as any).facts).toBeUndefined()
    expect((d as any).contacts).toBeUndefined()
  })

  it('infos 字段规范化：未知形式回落文本，多余字段不保留', () => {
    const d = normalizeResume({
      infos: [{ label: 'A', value: 'B', kind: 'weird', copyable: 'yes' }],
    })
    expect(d.infos[0]).toEqual({ label: 'A', value: 'B', kind: 'text' })
  })

  it('visibleInfos 过滤空条目，infoLinkTarget 只在链接形式生效', () => {
    const d = normalizeResume({
      infos: [
        { label: '城市', value: '广州', kind: 'text' },
        { label: 'GitHub', value: 'github.com/ycub', kind: 'link' },
        { label: '待填', value: '', kind: 'text' },
      ],
    })
    const list = visibleInfos(d)
    expect(list.map((i) => i.label)).toEqual(['城市', 'GitHub'])
    expect(infoLinkTarget(list[0])).toBe('')
    expect(infoLinkTarget(list[1])).toBe('https://github.com/ycub')
    expect(infoLinkTarget({ label: '', value: 'a@b.com', kind: 'link' })).toBe('mailto:a@b.com')
  })

  it('旧 workStart 迁移成工作年限条目，展示时自动换算', () => {
    const d = normalizeResume({ workStart: '2024-07' })
    expect(d.infos).toEqual([{ label: '工作年限', value: '2024-07', kind: 'text' }])
    expect(d).not.toHaveProperty('workStart')
    const list = visibleInfos(d)
    expect(list.map((i) => i.value)).toEqual([workYears('2024-07')])

    const kept = normalizeResume({
      workStart: '2024-07',
      infos: [{ label: '工作年限', value: '2023-01' }],
    })
    expect(kept.infos.map((i) => i.value)).toEqual(['2023-01'])

    const manual = visibleInfos(normalizeResume({ infos: [{ label: '工作年限', value: '应届' }] }))
    expect(manual[0].value).toBe('应届')
    expect(visibleInfos(normalizeResume({ infos: [{ label: '工作年限', value: '' }] }))).toEqual([])
  })

  it('GitHub 条目填裸用户名或完整链接都能自动指向主页', () => {
    const target = (value: string) => infoLinkTarget({ label: 'GitHub', value, kind: 'link' })
    expect(target('octocat')).toBe('https://github.com/octocat')
    expect(target('https://github.com/octocat')).toBe('https://github.com/octocat')
    expect(target('github.com/octocat')).toBe('https://github.com/octocat')
    expect(target('中文')).toBe('')
    expect(infoLinkTarget({ label: '电话', value: 'octocat', kind: 'link' })).toBe('')
  })

  it('normalizeInfoHref 把裸邮箱 / 电话 / 域名补成绝对 URI，无效内容不成链', () => {
    expect(normalizeInfoHref('a@b.com')).toBe('mailto:a@b.com')
    expect(normalizeInfoHref('138 0000 0000')).toBe('tel:13800000000')
    expect(normalizeInfoHref('github.com/ycub')).toBe('https://github.com/ycub')
    expect(normalizeInfoHref('https://a.com/x')).toBe('https://a.com/x')
    expect(normalizeInfoHref('wx-demo')).toBe('')
    expect(normalizeInfoHref('广州')).toBe('')
    expect(normalizeInfoHref('/resume.pdf')).toBe('')
  })

  it('countInvalidLinks 只统计设成链接形式却没有有效目标的条目', () => {
    const d = normalizeResume({
      infos: [
        { label: '博客', value: 'a.com', kind: 'link' },
        { label: '主页', value: '个人主页', kind: 'link' },
        { label: '微信', value: 'wx-demo', kind: 'link' },
        { label: '城市', value: '广州', kind: 'text' },
        { label: '待填', value: '', kind: 'link' },
      ],
    })
    expect(countInvalidLinks(d)).toBe(2)
  })

  it('旧 sectionOrder 过滤未知/重复项并补齐', () => {
    const d = normalizeResume({ name: 'A', sectionOrder: ['projects', 'xxx', 'projects'] })
    expect(d.sections.map((s) => s.id)).toEqual([
      'projects',
      'skills',
      'education',
      'honors',
      'experience',
    ])
  })

  it('旧 hiddenSections / sectionTitles 迁移到容器属性', () => {
    const d = normalizeResume({
      name: 'A',
      hiddenSections: ['skills', 'nope'],
      sectionTitles: { experience: '实习经历' },
    })
    expect(sectionOf(d, 'skills').hidden).toBe(true)
    expect(sectionOf(d, 'education').hidden).toBe(false)
    expect(sectionOf(d, 'experience').title).toBe('实习经历')
    expect(sectionOf(d, 'projects').title).toBe('项目经历')
    expect(d).not.toHaveProperty('hiddenSections')
    expect(d).not.toHaveProperty('sectionTitles')
  })

  it('旧 customSections 迁移为统一容器，条目型拆成多个块', () => {
    const d = normalizeResume({
      customSections: [
        { id: 'c1', title: '开源贡献', items: ['提了 PR', '写了文档'] },
        {
          id: 'c2',
          title: '竞赛经历',
          kind: 'entrylist',
          items: [{ unit: 'XX 竞赛', subtitle: '省二', bullets: ['获奖'] }],
        },
      ],
      sectionOrder: ['skills', 'c1', 'c2', 'education', 'honors', 'experience', 'projects'],
    })
    const c1 = sectionOf(d, 'c1')
    expect(c1.blocks).toEqual([
      { id: `${c1.id}-text-0`, kind: 'text', lines: ['提了 PR', '写了文档'] },
    ])
    const c2 = sectionOf(d, 'c2')
    expect(c2.blocks[0]).toMatchObject({ kind: 'entry', unit: 'XX 竞赛', lines: ['- 获奖'] })
    expect(d.sections.map((s) => s.id)).toEqual([
      'skills',
      'c1',
      'c2',
      'education',
      'honors',
      'experience',
      'projects',
    ])
    expect(d).not.toHaveProperty('customSections')
  })

  it('sections 里的旧项目块读取时转成条目块', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'p',
          title: '项目经历',
          hidden: false,
          blocks: [
            {
              id: 'old-proj',
              kind: 'project',
              name: 'XX 项目',
              subtitle: '独立开发',
              period: '2025',
              description: '项目描述。',
              stack: 'Vue 3',
              bullets: ['做了 A'],
            },
          ],
        },
      ],
    })
    const b: any = sectionOf(d, 'p')!.blocks[0]
    expect(b).toMatchObject({
      id: 'old-proj',
      kind: 'entry',
      unit: 'XX 项目',
      metaBelow: '独立开发',
      metaRight: '2025',
    })
    expect(b.lines).toEqual(['**项目描述：**', '项目描述。', '**技术栈：**', 'Vue 3', '- 做了 A'])
    expect(Object.keys(b).sort()).toEqual([
      'id',
      'kind',
      'lines',
      'metaBelow',
      'metaCenter',
      'metaRight',
      'unit',
    ])
    for (const section of d.sections) {
      for (const block of section.blocks) expect(['text', 'entry']).toContain(block.kind)
    }
  })

  it('新项目块读取后保持项目块类型与字段', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'p',
          title: '项目经历',
          hidden: false,
          blocks: [
            {
              id: 'new-proj',
              kind: 'project',
              unit: 'XX 项目',
              metaCenter: '独立开发',
              metaRight: '2025',
              metaBelow: 'Vue 3',
              lines: ['- 做了 A'],
            },
          ],
        },
      ],
    })
    expect(sectionOf(d, 'p')!.blocks[0]).toEqual({
      id: 'new-proj',
      kind: 'project',
      unit: 'XX 项目',
      metaCenter: '独立开发',
      metaRight: '2025',
      metaBelow: 'Vue 3',
      lines: ['- 做了 A'],
    })
  })

  it('默认项目经历区块放一个项目块', () => {
    const projects = emptyResume().sections.find((s) => s.id === 'projects')!
    expect(projects.blocks).toHaveLength(1)
    expect(projects.blocks[0].kind).toBe('project')
  })

  it('normalizeResume({}) 的区块骨架与 emptyResume 一致', () => {
    expect(normalizeResume({}).sections).toEqual(emptyResume().sections)
  })

  it('旧数据的空区块迁移后带默认空块，可直接填写', () => {
    const d = normalizeResume({
      name: 'A',
      honors: [],
      customSections: [{ id: 'c1', title: '开源贡献', items: [] }],
    })
    expect(blocksOf(d, 'honors')[0].kind).toBe('text')
    expect(blocksOf(d, 'c1')[0].kind).toBe('text')
  })

  it('validateResume 姓名为空时报错', () => {
    expect(validateResume(emptyResume())).toContain('请填写姓名')
    expect(validateResume(normalizeResume({ name: 'A' }))).toEqual([])
  })

  it('orderedSections / visibleSections 按数组顺序且跳过隐藏', () => {
    const d = normalizeResume({ name: 'A' })
    d.sections = [
      sectionOf(d, 'projects'),
      sectionOf(d, 'skills'),
      ...d.sections.filter((s) => !['projects', 'skills'].includes(s.id)),
    ]
    expect(
      orderedSections(d)
        .map((s) => s.id)
        .slice(0, 2),
    ).toEqual(['projects', 'skills'])
    sectionOf(d, 'honors').hidden = true
    expect(visibleSections(d).map((s) => s.id)).not.toContain('honors')
  })

  it('sectionTitle 直接读容器标题', () => {
    const d = normalizeResume({ name: 'A' })
    expect(sectionTitle(d, 'skills')).toBe('专业技能')
    sectionOf(d, 'experience').title = '实习经历'
    expect(sectionTitle(d, 'experience')).toBe('实习经历')
  })

  it('读入外部数据时重名区块按序号区分，保证标题唯一', () => {
    const d = normalizeResume({
      name: 'A',
      sections: [
        { id: 'a', title: '自定义区块', hidden: false, blocks: [] },
        { id: 'b', title: '自定义区块', hidden: false, blocks: [] },
        { id: 'c', title: '自定义区块', hidden: false, blocks: [] },
        { id: 'd', title: '专业技能', hidden: false, blocks: [] },
      ],
    })
    expect(d.sections.map((s) => s.title)).toEqual([
      '自定义区块',
      '自定义区块 2',
      '自定义区块 3',
      '专业技能',
    ])
  })

  it('右侧内容是自由文本，旧数据的 start / end 自动合并', () => {
    const d = normalizeResume({
      experience: [
        { unit: 'A', start: '2024-07', end: '2025-09' },
        { unit: 'B', start: '', end: '2027 届' },
        { unit: 'C', start: '2025 春', end: '' },
        { unit: 'D', start: '', end: '' },
        { unit: 'E', period: '大三上', start: '2020-01', end: '2020-02' },
      ],
    })
    expect(blocksOf(d, 'experience').map((b: any) => b.metaRight)).toEqual([
      '2024-07 ~ 2025-09',
      '2027 届',
      '2025 春',
      '',
      '大三上',
    ])
    for (const b of blocksOf(d, 'experience')) {
      expect(b).not.toHaveProperty('start')
      expect(b).not.toHaveProperty('end')
    }
  })

  it('旧副标题与时间落在同一位置时合并到同一个输入框', () => {
    const d = normalizeResume({
      sections: [
        {
          id: 'projects',
          title: '项目经历',
          hidden: false,
          entryLayout: { subtitlePosition: 'right', datePosition: 'right' },
          blocks: [
            {
              id: 'p',
              kind: 'entry',
              unit: 'yResume',
              subtitle: '独立开发',
              period: '2025-03 ~ 2025-06',
              lines: [],
            },
          ],
        },
      ],
    })
    const b: any = blocksOf(d, 'projects')[0]
    expect(b.metaRight).toBe('独立开发 / 2025-03 ~ 2025-06')
    expect(b.metaCenter).toBe('')
    expect(b.metaBelow).toBe('')
  })

  it('模板一次性展开成普通容器，之后可自由混排任意块', () => {
    const s = createSection('certificates')
    expect(s.title).toBe('技能证书')
    expect(s.blocks.map((b) => b.kind)).toEqual(['text'])
    expect(s).not.toHaveProperty('templateId')
    expect(s.blocks.some(blockHasContent)).toBe(false)
    s.blocks.push(createBlock('entry'))
    expect(s.blocks.map((b) => b.kind)).toEqual(['text', 'entry'])
  })

  it('空白区块不含任何块，重复 id 会被改写', () => {
    const s = createSection()
    expect(s.blocks).toEqual([])
    const d = normalizeResume({
      sections: [
        { id: 'x', title: 'A', blocks: [], hidden: false },
        { id: 'x', title: 'B', blocks: [], hidden: false },
      ],
    })
    expect(d.sections[0].id).not.toBe(d.sections[1].id)
  })

  it('空块不算内容，有内容才算', () => {
    expect(blockHasContent(createBlock('text'))).toBe(false)
    expect(blockHasContent(createBlock('entry'))).toBe(false)
    expect(blockHasContent({ id: 'x', kind: 'text', lines: ['Vue'] })).toBe(true)
    const s = createSection('certificates')
    expect(sectionHasContent(s)).toBe(false)
    ;(s.blocks[0] as any).lines = ['证书']
    expect(sectionHasContent(s)).toBe(true)
  })

  it('新格式导出后再规范化完全等价', () => {
    const d = normalizeResume({ name: '张三', skills: ['Vue'] })
    const s = createSection('portfolio')
    s.hidden = true
    d.sections.unshift(s)
    d.theme.headerStyle = 'left'
    expect(normalizeResume(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })

  it('旧数据的 minimal 版式迁移成头部左对齐，旧字段被剥离', () => {
    expect(normalizeResume({ template: 'minimal' }).theme.headerStyle).toBe('left')
    const sidebar = normalizeResume({ template: 'sidebar' })
    expect(sidebar).not.toHaveProperty('template')
    expect(sidebar.theme.headerStyle).toBeUndefined()
    // 显式配置过的 headerStyle 不被旧版式覆盖
    expect(
      normalizeResume({ template: 'minimal', theme: { headerStyle: 'center' } }).theme.headerStyle,
    ).toBe('center')
  })

  it('旧「两栏」模板迁移成双栏并把教育经历放左栏', () => {
    const d = normalizeResume({ name: 'A', skills: ['Vue'], theme: { stylePreset: 'columns' } })
    expect(d.theme.layout).toBe('columns')
    expect(d.theme).not.toHaveProperty('stylePreset')
    expect(d.sections.find((s) => s.id === 'education')?.column).toBe('left')
    expect(d.sections.find((s) => s.id === 'skills')?.column).toBeUndefined()
  })

  it('旧色块模板迁移成区块标题样式', () => {
    const d = normalizeResume({ name: 'A', theme: { stylePreset: 'band' } })
    expect(d.theme.layout).toBe('single')
    expect(d.theme.sectionHeadingStyle).toBe('band')
    expect(d.theme.sectionHeadingAlign).toBe('left')
    expect(d.theme.sectionHeadingBold).toBe(true)
  })

  it('旧 sectionHeading 字符串迁移成样式 + 对齐', () => {
    const d = normalizeResume({ name: 'A', theme: { sectionHeading: 'center' } })
    expect(d.theme).not.toHaveProperty('sectionHeading')
    expect(d.theme.sectionHeadingStyle).toBe('underline')
    expect(d.theme.sectionHeadingAlign).toBe('center')
  })

  it('workYears 计算年月', () => {
    const now = new Date(2026, 0, 15)
    expect(workYears('2024-07', now)).toBe('1 年 6 个月')
    expect(workYears('2024-01', now)).toBe('2 年')
    expect(workYears('', now)).toBe('')
  })

  it('githubHandleOf 从 GitHub 信息条目解析用户名，兼容旧 githubUser 字段', () => {
    const fromItem = (value: string) =>
      githubHandleOf(normalizeResume({ infos: [{ label: 'GitHub', value }] }))
    expect(fromItem('octocat')).toBe('octocat')
    expect(fromItem('github.com/octocat')).toBe('octocat')
    expect(fromItem('https://github.com/octocat?tab=repos')).toBe('octocat')
    expect(fromItem('不是用户名')).toBe('')
    expect(fromItem('')).toBe('')
    expect(githubHandleOf(normalizeResume({ githubUser: 'legacy-user' }))).toBe('legacy-user')
    expect(
      githubHandleOf(
        normalizeResume({ infos: [{ label: 'GitHub', value: '中文' }], githubUser: 'legacy' }),
      ),
    ).toBe('legacy')
    expect(githubHandleOf(normalizeResume({ infos: [{ label: '博客', value: 'octocat' }] }))).toBe(
      '',
    )
  })
})
