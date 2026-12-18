import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { LOCALES, currentLocale, normalizeLocale, setLocale, t, tn } from '../src/lib/i18n'
import en from '../src/i18n/en'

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
    // 中文模式直接替换原文占位符
    expect(t('已导入 {n} 份简历', { n: 3 })).toBe('已导入 3 份简历')
    expect(t('已导入 {n} 份简历')).toBe('已导入 {n} 份简历')
    // 英文模式下若该条已翻译，占位符同样替换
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
})
