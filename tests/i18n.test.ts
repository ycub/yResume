import { describe, expect, it } from 'vite-plus/test'
import { t } from '../src/lib/i18n'

describe('界面文案', () => {
  it('中文原样返回，支持占位符替换且未提供的占位符保持原样', () => {
    expect(t('保存')).toBe('保存')
    expect(t('已导入 {n} 份简历', { n: 3 })).toBe('已导入 3 份简历')
    expect(t('已导入 {n} 份简历')).toBe('已导入 {n} 份简历')
  })
})
