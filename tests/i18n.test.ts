import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { LOCALES, currentLocale, normalizeLocale, setLocale, t, tn } from '../src/lib/i18n'
import en from '../src/i18n/en'
import {
  BLOCK_KIND_LABELS,
  createSection,
  ENTRY_FIELDS,
  fixedKindOf,
  INFO_PRESETS,
  isWorkYearsLabel,
  PROJECT_FIELDS,
  SECTION_TEMPLATES,
} from '../src/lib/resume-model'
import { INFO_ICON_OPTIONS } from '../src/components/resume/parts/info-icons'
import { RESUME_PRESETS } from '../src/lib/resume-presets'

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(ts|vue)$/.test(entry.name)) out.push(full)
  }
  return out
}

function usedSourceKeys(): string[] {
  const root = path.resolve(process.cwd(), 'src')
  const keys: string[] = []
  const re = /\bt[n]?\(\s*(['"])((?:\\.|(?!\1)[^\\])*?)\1/g
  for (const file of walk(root)) {
    if (file.replace(/\\/g, '/').includes('/src/i18n/')) continue
    const source = fs.readFileSync(file, 'utf8')
    let match: RegExpExecArray | null
    while ((match = re.exec(source))) {
      const key = match[2].replace(/\\(.)/g, '$1')
      if (/[\u4e00-\u9fff]/.test(key)) keys.push(key)
    }
  }
  return keys
}

function dynamicKeys(): string[] {
  return [
    ...INFO_PRESETS.map((p) => p.label),
    ...SECTION_TEMPLATES.flatMap((s) => [s.label, s.title]),
    ...Object.values(BLOCK_KIND_LABELS),
    ...ENTRY_FIELDS.flatMap((f) => [f.label, f.placeholder ?? '']),
    ...PROJECT_FIELDS.flatMap((f) => [f.label, f.placeholder ?? '']),
    ...INFO_ICON_OPTIONS.map((o) => o.label),
    ...RESUME_PRESETS.flatMap((p) => [p.label, p.hint]),
    '上移信息',
    '下移信息',
    '上移块',
    '下移块',
    '删除信息',
    '删除块',
    '搜索区块',
    '搜索信息',
    '搜索块',
  ].filter((key) => /[\u4e00-\u9fff]/.test(key))
}

describe('界面语言', () => {
  beforeEach(() => setLocale('zh'))

  it('语言只有中文与英文，未知值回落到中文', () => {
    expect(LOCALES.map((l) => l.value)).toEqual(['zh', 'en'])
    expect(normalizeLocale('en')).toBe('en')
    expect(normalizeLocale('fr')).toBe('zh')
    expect(normalizeLocale(undefined)).toBe('zh')
  })

  it('中文模式返回原文，英文模式查表', () => {
    expect(t('保存')).toBe('保存')
    setLocale('en')
    expect(currentLocale.value).toBe('en')
    expect(t('保存')).toBe('Save')
  })

  it('缺失的英文翻译回退中文原文，不会出现空白', () => {
    setLocale('en')
    const missing = '这条文案故意没有英文翻译'
    expect(en[missing]).toBeUndefined()
    expect(t(missing)).toBe(missing)
  })

  it('支持占位符替换，未提供的占位符保持原样', () => {
    expect(t('已导入 {n} 份简历', { n: 3 })).toBe('已导入 3 份简历')
    expect(t('已导入 {n} 份简历')).toBe('已导入 {n} 份简历')
    setLocale('en')
    const translated = t('已导入 {n} 份简历', { n: 3 })
    expect(translated).not.toContain('{n}')
    expect(translated).toContain('3')
  })

  it('切换语言时同步 html lang', () => {
    setLocale('en')
    expect(document.documentElement.lang).toBe('en')
    setLocale('zh')
    expect(document.documentElement.lang).toBe('zh-CN')
  })

  it('英文按数量选择单复数，中文始终用同一句', () => {
    expect(tn('{n} 份简历', '{n} resume', '{n} resumes', 1, { n: 1 })).toBe('1 份简历')
    expect(tn('{n} 份简历', '{n} resume', '{n} resumes', 3, { n: 3 })).toBe('3 份简历')

    setLocale('en')
    expect(tn('{n} 份简历', '{n} resume', '{n} resumes', 1, { n: 1 })).toBe('1 resume')
    expect(tn('{n} 份简历', '{n} resume', '{n} resumes', 0, { n: 0 })).toBe('0 resumes')
    expect(tn('{n} 份简历', '{n} resume', '{n} resumes', 5, { n: 5 })).toBe('5 resumes')
  })

  it('英文下默认区块标题与常用信息形式随语言切换', () => {
    setLocale('en')
    expect(createSection('skills').title).toBe('Skills')
    expect(fixedKindOf('Phone')).toBe('link')
    expect(isWorkYearsLabel('Years of experience')).toBe(true)
    setLocale('zh')
    expect(createSection('skills').title).toBe('专业技能')
  })

  it('所有界面文案与动态字段标签都有英文翻译', () => {
    const keys = [...usedSourceKeys(), ...dynamicKeys()]
    const missing = [...new Set(keys)].filter((key) => !en[key])
    expect(missing).toEqual([])
  })
})
