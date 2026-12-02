import {
  DEFAULT_SECTION_IDS,
  DEFAULT_SECTION_TEMPLATES,
  newId,
  normalizeResume,
  sectionFromTemplate,
  type EntryBlock,
  type InfoItem,
  type ResumeData,
  type ResumeSection,
  type SectionId,
  type TextBlock,
} from './resume-model'

export type ResumePresetId = 'blank' | 'campus' | 'engineer' | 'product'

export interface ResumePreset {
  id: ResumePresetId
  /** 卡片标题 */
  label: string
  /** 卡片副标题：这套模板适合谁 */
  hint: string
  build: () => ResumeData
}

const text = (lines: string[]): TextBlock => ({ id: newId('blk'), kind: 'text', lines })
const entry = (unit: string, center: string, right: string, bullets: string[]): EntryBlock => ({
  id: newId('blk'),
  kind: 'entry',
  unit,
  metaCenter: center,
  metaRight: right,
  metaBelow: '',
  lines: bullets.map((b) => `- ${b}`),
})
const project = (
  name: string,
  right: string,
  description: string,
  stack: string,
  bullets: string[],
): EntryBlock => ({
  id: newId('blk'),
  kind: 'entry',
  unit: name,
  metaCenter: '',
  metaRight: right,
  metaBelow: '',
  lines: ['**项目描述：**', description, '**技术栈：**', stack, ...bullets.map((b) => `- ${b}`)],
})

function buildSections(
  content: Partial<Record<SectionId, ResumeSection['blocks']>>,
  order?: SectionId[],
  titles?: Partial<Record<SectionId, string>>,
): ResumeSection[] {
  const sections = DEFAULT_SECTION_TEMPLATES.map((t) => sectionFromTemplate(t, t.id))
  for (const s of sections) {
    const id = s.id as SectionId
    if (content[id]) s.blocks = content[id]!
    if (titles?.[id]) s.title = titles[id]!
  }
  if (!order) return sections
  const byId = new Map(sections.map((s) => [s.id, s]))
  return [
    ...order.map((id) => byId.get(id)!).filter(Boolean),
    ...sections.filter((s) => !order.includes(s.id as SectionId)),
  ]
}

const phone = (): InfoItem => ({
  label: '电话',
  value: '138-0000-0000',
  kind: 'link',
  icon: 'lucide:phone',
})
const email = (): InfoItem => ({
  label: '邮箱',
  value: 'your@email.com',
  kind: 'link',
  icon: 'lucide:mail',
})
const github = (): InfoItem => ({
  label: 'GitHub',
  value: 'your-github',
  kind: 'link',
  icon: 'simple-icons:github',
})
const city = (value = '杭州'): InfoItem => ({
  label: '城市',
  value,
  kind: 'text',
  icon: 'lucide:map-pin',
})

/** 校招：教育经历靠前，实习 / 项目 / 荣誉补足经历 */
function campus(): ResumeData {
  return normalizeResume({
    role: '求职意向：前端开发工程师（校招）',
    infos: [
      { label: '求职状态', value: '2027 届 · 可实习', kind: 'text', icon: 'lucide:briefcase' },
      city(),
      phone(),
      email(),
      github(),
    ],
    summary:
      '一句话介绍：**XX 大学 XX 专业 2027 届**，X 段实习 + X 个可运行项目，方向是 XX，想找 XX 岗位。（面试官只看这一行就能记住你）',
    sections: buildSections(
      {
        skills: [
          text([
            '熟悉 **HTML / CSS / JavaScript**，能手写响应式页面并处理常见兼容问题。',
            '掌握 **Vue 3 + TypeScript**，能独立完成组件拆分、状态管理与接口联调。',
            '了解 **构建与部署（Vite / Git）**，能排查打包、依赖与线上环境问题。',
            '有 **团队协作习惯**：按 PR 流程提交、写清注释与文档、能做 Code Review。',
          ]),
        ],
        education: [
          entry('XX 大学', '计算机科学与技术 · 本科', '2023-09 ~ 2027-06', [
            '主修课程：数据结构、操作系统、计算机网络、数据库原理',
            'GPA 3.X / 4.0，专业前 XX%（没有优势就删掉这一行）',
          ]),
        ],
        honors: [
          text([
            '（示例）XXXX 竞赛 Web 应用开发 **省级二等奖**（年份）',
            '（示例）校级一等奖学金（2024—2025 学年）',
          ]),
        ],
        experience: [
          entry('XX 科技有限公司', '前端开发 实习生', '2026-05 ~ 2026-09', [
            '负责 **XX 后台模块**：独立完成列表、表单与权限控制，累计上线 X 个页面。',
            '优化 **首屏加载**：拆分路由与依赖，首屏时间从 X s 降到 Y s。',
            '与后端、设计按周迭代，用 Git 提交 PR 并参与 Code Review。',
          ]),
        ],
        projects: [
          project(
            'XX 简历生成器',
            '独立开发',
            '面向求职者的一页式简历工具，支持模板切换与 PDF 导出。',
            'Vue 3 + TypeScript + Vite',
            [
              '实现 **实时预览与分页**：按 A4 尺寸切片，导出结果与预览一致。',
              '处理 **打印与导出**：解决 PDF 链接丢失、页尾留白等问题。',
            ],
          ),
          project(
            'XX 校园二手交易小程序',
            '前端负责人（3 人团队）',
            '校园二手物品交易平台，覆盖发布、检索、私信三类场景。',
            '微信小程序 + 云开发',
            [
              '负责 **前端页面与交互**：X 个页面，统一组件与主题。',
              '上线后累计用户 X 人，日均访问 X 次。',
            ],
          ),
        ],
      },
      ['education', 'skills', 'experience', 'projects', 'honors'],
    ),
  })
}

/** 技术社招：工作经历为主线，技能与教育落到左栏 */
function engineer(): ResumeData {
  return normalizeResume({
    role: '求职意向：高级前端工程师',
    infos: [
      city('杭州'),
      phone(),
      email(),
      github(),
      { label: '博客', value: 'your-blog.dev', kind: 'link', icon: 'lucide:globe' },
    ],
    summary:
      '**X 年前端经验**，主要做 XX（中后台 / 可视化 / 低代码）方向。擅长 XX，最近在 XX 上做过 XX，带来 XX 结果。',
    sections: buildSections(
      {
        skills: [
          text([
            '**Vue / React 生态**：能驾驭大型中后台项目，熟悉状态管理、路由与组件库二次开发。',
            '**工程化**：Vite / Webpack 构建优化，长期维护 X 个项目的 CI 与发布流程。',
            '**性能与体验**：首屏、长列表、图表渲染优化，能把 XX 指标从 A 降到 B。',
            '**质量保障**：单元测试与 E2E 落地经验，线上问题定位与复盘闭环。',
            '**协作**：带过 X 人小组，能做需求拆解、方案评审与新人培养。',
          ]),
        ],
        experience: [
          entry('XX 网络科技有限公司', '高级前端工程师', '2024-03 ~ 至今', [
            '负责 **XX 平台前端**（X 万行代码 / X 人协作），主导架构升级，构建时间从 X min 降到 Y min。',
            '落地 **性能优化专项**：首屏 LCP 从 X s 降到 Y s，卡顿率下降 X%。',
            '推动 **组件库与规范**：沉淀 X 个业务组件，重复开发工时下降 X%。',
          ]),
          entry('XX 信息技术有限公司', '前端开发工程师', '2022-07 ~ 2024-02', [
            '独立负责 **XX 业务线**（日活 X 万），完成 X 个版本迭代，零重大线上事故。',
            '与后端共建 **接口契约**，联调返工率下降 X%。',
          ]),
        ],
        projects: [
          project(
            'XX 数据看板',
            '前端负责人',
            '面向运营的实时数据看板，支持自定义图表与多维度下钻。',
            'Vue 3 + TypeScript + ECharts + Vite',
            [
              '设计 **图表配置协议**，把新增看板的开发成本从 X 天压到 Y 小时。',
              '处理 **大数据量渲染**：虚拟滚动 + 分片计算，1 万行表格滚动稳定 60fps。',
            ],
          ),
        ],
        education: [entry('XX 大学', '软件工程 · 本科', '2018-09 ~ 2022-06', [])],
      },
      ['experience', 'projects', 'skills', 'education', 'honors'],
    ),
  })
}

/** 产品 / 运营：按公司排经历，强调数据结果与跨团队协作 */
function product(): ResumeData {
  return normalizeResume({
    role: '求职意向：产品经理',
    infos: [
      city('深圳'),
      phone(),
      email(),
      { label: '作品集', value: 'your-portfolio.com', kind: 'link', icon: 'lucide:link' },
    ],
    summary:
      '**X 年产品经验**，负责过 XX（B 端 / C 端）产品，擅长 XX。做过最拿得出手的一件事：把 XX 从 A 做到 B，指标提升 X%。',
    sections: buildSections(
      {
        skills: [
          text([
            '**需求与方案**：能独立完成调研、竞品分析、需求文档与原型，方案一次评审通过率 X%。',
            '**数据分析**：熟练用 SQL / 埋点看漏斗与留存，能定位 XX 类问题的真实瓶颈。',
            '**项目推进**：跨设计、研发、运营协作，管理 X 人项目群，按期交付率 X%。',
            '**工具**：Axure / Figma / Xmind / 飞书多维表格。',
          ]),
        ],
        experience: [
          entry('XX 科技有限公司', '产品经理', '2023-06 ~ 至今', [
            '负责 **XX 产品线**（日活 X 万 / 月营收 X 万），主导 X 个版本的核心功能设计。',
            '通过 **XX 改版**把转化率从 X% 提升到 Y%，对应月增收入 X 万元。',
            '建立 **需求分级与灰度机制**，需求吞吐量提升 X%，返工率下降 X%。',
          ]),
          entry('XX 网络有限公司', '产品助理 → 产品经理', '2021-07 ~ 2023-05', [
            '从 0 到 1 参与 **XX 小程序**，上线 3 个月做到 X 万用户。',
            '负责 **数据看板与周报**，把复盘从人工统计改为自动出数。',
          ]),
        ],
        projects: [
          project(
            'XX 会员增长项目',
            '产品负责人',
            '围绕付费转化与续费做的一整套策略改造，覆盖定价、权益与触达。',
            '需求分析 · A/B 实验 · 数据看板',
            [
              '拆解 **转化漏斗**，定位到 XX 环节流失最严重，重做权益说明页。',
              '设计 **A/B 实验**：付费转化率提升 X%，续费率提升 Y%。',
            ],
          ),
        ],
        education: [entry('XX 大学', '工商管理 · 本科', '2017-09 ~ 2021-06', [])],
      },
      ['experience', 'projects', 'skills', 'education', 'honors'],
      { projects: '项目成果' },
    ),
  })
}

/** 新建简历可选的起步内容；第一项是空简历，其余是常见岗位的内容骨架 */
export const RESUME_PRESETS: ResumePreset[] = [
  {
    id: 'blank',
    label: '空白简历',
    hint: '只有区块骨架，内容全部自己填',
    build: () => normalizeResume({}),
  },
  {
    id: 'campus',
    label: '应届生 / 校招',
    hint: '教育经历在前，实习与项目补足经历',
    build: campus,
  },
  {
    id: 'engineer',
    label: '技术社招',
    hint: '工作经历为主线，技能与教育靠后',
    build: engineer,
  },
  {
    id: 'product',
    label: '产品 / 运营',
    hint: '按公司排经历，强调数据结果',
    build: product,
  },
]

/** 未知 id 回退到空白，避免旧数据或手改配置打不开 */
export function presetById(id?: string): ResumePreset {
  return RESUME_PRESETS.find((p) => p.id === id) ?? RESUME_PRESETS[0]
}

/** 生成预置模板的简历数据 */
export function presetResume(id?: string): ResumeData {
  return presetById(id).build()
}

export { DEFAULT_SECTION_IDS }
