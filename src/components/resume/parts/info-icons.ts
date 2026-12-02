import { Icon, loadIcons } from '@iconify/vue'
import { defineComponent, h, markRaw, type Component } from 'vue'
import { normalizeInfoIcon, type InfoIconKey, type InfoItem } from '~/lib/resume-model'

/** 选择器首屏的常用图标：中文名 + Iconify 图标名 */
export const INFO_ICON_OPTIONS: { key: InfoIconKey; label: string }[] = [
  { key: 'lucide:phone', label: '电话' },
  { key: 'lucide:mail', label: '邮箱' },
  { key: 'simple-icons:wechat', label: '微信' },
  { key: 'simple-icons:github', label: 'GitHub' },
  { key: 'lucide:map-pin', label: '位置' },
  { key: 'lucide:globe', label: '网站' },
  { key: 'lucide:briefcase', label: '职务' },
  { key: 'lucide:link', label: '链接' },
  { key: 'lucide:user', label: '姓名' },
  { key: 'lucide:calendar-days', label: '日期' },
  { key: 'lucide:graduation-cap', label: '学历' },
  { key: 'lucide:building', label: '公司' },
  { key: 'lucide:clock-3', label: '时间' },
  { key: 'lucide:award', label: '奖项' },
  { key: 'lucide:hash', label: '编号' },
  { key: 'lucide:smartphone', label: '手机' },
  { key: 'lucide:flag', label: '政治面貌' },
  { key: 'lucide:wallet', label: '薪资' },
  { key: 'simple-icons:qq', label: 'QQ' },
  { key: 'simple-icons:juejin', label: '掘金' },
  { key: 'simple-icons:csdn', label: 'CSDN' },
  { key: 'simple-icons:zhihu', label: '知乎' },
  { key: 'simple-icons:bilibili', label: '哔哩哔哩' },
  { key: 'simple-icons:gitlab', label: 'GitLab' },
  { key: 'simple-icons:gitee', label: 'Gitee' },
  { key: 'simple-icons:leetcode', label: 'LeetCode' },
  { key: 'simple-icons:stackoverflow', label: 'Stack Overflow' },
  { key: 'simple-icons:codeforces', label: 'Codeforces' },
]

const COMPONENTS = new Map<string, Component>()

/** 图标名对应的组件，按 key 缓存，避免每次渲染都重建组件导致重新加载 */
export function iconComponent(key: InfoIconKey | undefined): Component | null {
  const name = normalizeInfoIcon(key)
  if (!name) return null
  let comp = COMPONENTS.get(name)
  if (!comp) {
    comp = defineComponent({
      name: 'ResumeIcon',
      render() {
        return h(Icon, { icon: name })
      },
    })
    COMPONENTS.set(name, markRaw(comp))
  }
  return comp
}

/** 只认手动指定的图标；未指定或非法值都不显示 */
export function iconOf(item: InfoItem): Component | null {
  return iconComponent(item.icon)
}

/** 导出前预载图标，避免异步加载导致打印 / 截图里图标缺失 */
export async function preloadInfoIcons(items: InfoItem[]): Promise<void> {
  const names = [...new Set(items.map((item) => normalizeInfoIcon(item.icon)).filter(Boolean))]
  if (!names.length) return
  await new Promise<void>((resolve) => loadIcons(names as string[], () => resolve()))
}
