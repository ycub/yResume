import { describe, expect, it } from 'vite-plus/test'
import { exportBaseName, preparePdfDocument, sanitizeFilenamePart } from '../src/lib/exporters'
import { normalizeResume } from '../src/lib/resume-model'
import { resumeFileNameError } from '../src/lib/resume-repo'

describe('sanitizeFilenamePart', () => {
  it('去除文件系统非法字符并折叠空白', () => {
    expect(sanitizeFilenamePart(' 严/能\\洲:前端*?"<>| 简历 ')).toBe('严 能 洲 前端 简历')
  })
  it('全非法字符时返回空串', () => {
    expect(sanitizeFilenamePart('///***')).toBe('')
  })
})

describe('exportBaseName', () => {
  it('使用简历文件名', () => {
    expect(exportBaseName('前端-张三')).toBe('前端-张三')
  })
  it('文件名带扩展名时去掉', () => {
    expect(exportBaseName('张三-前端开发.PDF')).toBe('张三-前端开发')
  })
  it('文件名为空时回退 resume', () => {
    expect(exportBaseName('')).toBe('resume')
  })
  it('文件名中的非法字符被清洗', () => {
    expect(exportBaseName('a/b:c')).toBe('a b c')
  })
})

describe('文件名校验', () => {
  it('拒绝 Windows 保留名、控制字符和尾点', () => {
    expect(resumeFileNameError('CON')).toContain('保留名称')
    expect(resumeFileNameError('nul.json')).toContain('保留名称')
    expect(resumeFileNameError('name\u0000')).toContain('控制字符')
    expect(resumeFileNameError('name.')).toContain('结尾')
  })
})

describe('PDF 分页准备', () => {
  it('标题与后文保持同页，正文块不整体禁止拆分', () => {
    document.body.innerHTML = `
      <div class="resume-doc">
        <h2 class="r-section-h">专业技能</h2>
        <div class="r-prose r-block"><ul><li>技能一</li><li>技能二</li></ul></div>
        <article class="r-entry r-block">
          <header class="r-entry-header"><h3>项目</h3></header>
          <div class="r-prose r-block">正文</div>
        </article>
      </div>
    `
    const doc = document.querySelector('.resume-doc') as HTMLElement
    preparePdfDocument(doc)
    const headings = Array.from(doc.querySelectorAll('.r-section-h, .r-entry-header'))
    expect(headings).toHaveLength(2)
    for (const heading of headings) {
      expect((heading as HTMLElement).style.getPropertyValue('break-after')).toBe('avoid')
    }
    const blocks = Array.from(doc.querySelectorAll('.r-block'))
    expect(blocks.length).toBeGreaterThan(0)
    expect(blocks.every((block) => !block.hasAttribute('divisionDisable'))).toBe(true)
  })
})

describe('简历数据 JSON 序列化兼容', () => {
  it('JSON 序列化后经 normalizeResume 还原与源数据一致', () => {
    const data = normalizeResume({
      name: '张三',
      skills: ['Vue'],
      infos: [{ label: '邮箱', value: 'a@b.com', kind: 'link', href: 'mailto:a@b.com' }],
      projects: [{ name: 'yResume', bullets: ['x'] }],
      sectionOrder: ['projects', 'skills'],
      hiddenSections: ['honors'],
      theme: { accent: '#2563eb', fontScale: 'compact' },
    })
    const roundTrip = normalizeResume(JSON.parse(JSON.stringify(data)))
    expect(roundTrip).toEqual(data)
  })
})
