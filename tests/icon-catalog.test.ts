import { describe, expect, it } from 'vite-plus/test'
import { INFO_ICON_OPTIONS, iconComponent } from '../src/components/resume/parts/info-icons'
import { normalizeInfoIcon } from '../src/lib/resume-model'

describe('图标目录', () => {
  it('常用图标都是 Iconify 名且可渲染', () => {
    expect(INFO_ICON_OPTIONS.length).toBeGreaterThan(20)
    for (const option of INFO_ICON_OPTIONS) {
      expect(normalizeInfoIcon(option.key)).toBe(option.key)
      expect(iconComponent(option.key)).toBeTruthy()
    }
  })

  it('常用图标覆盖社交、仓库与技术社区', () => {
    const keys = INFO_ICON_OPTIONS.map((option) => option.key)
    expect(keys).toEqual(
      expect.arrayContaining([
        'simple-icons:wechat',
        'simple-icons:github',
        'simple-icons:gitee',
        'simple-icons:gitlab',
        'simple-icons:juejin',
        'simple-icons:csdn',
        'simple-icons:zhihu',
        'simple-icons:bilibili',
        'simple-icons:leetcode',
        'simple-icons:codeforces',
      ]),
    )
  })

  it('只接受 Iconify 名，旧格式与非法值都丢弃', () => {
    expect(normalizeInfoIcon('lucide:phone')).toBe('lucide:phone')
    expect(normalizeInfoIcon('simple-icons:github')).toBe('simple-icons:github')
    expect(normalizeInfoIcon('phone')).toBeUndefined()
    expect(normalizeInfoIcon('Rocket')).toBeUndefined()
    expect(normalizeInfoIcon('lucide:')).toBeUndefined()
    expect(normalizeInfoIcon('')).toBeUndefined()
    expect(normalizeInfoIcon(undefined)).toBeUndefined()
  })
})
