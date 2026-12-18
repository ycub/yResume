import { computed, ref } from 'vue'
import en from '~/i18n/en'

export type Locale = 'zh' | 'en'

export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'zh', label: '中文' },
  { value: 'en', label: 'English' },
]

export function normalizeLocale(value: unknown): Locale {
  return value === 'en' ? 'en' : 'zh'
}

const locale = ref<Locale>('zh')

export const currentLocale = computed(() => locale.value)

export function setLocale(next: Locale): void {
  locale.value = normalizeLocale(next)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale.value === 'en' ? 'en' : 'zh-CN'
  }
}

/**
 * 以中文原文为 key 翻译界面文案：英文缺失时回退原文，新增文案不会出现空白。
 * 读取 locale.value 以便模板在切换语言时重新渲染。
 */
export function t(zh: string, params?: Record<string, string | number>): string {
  const template = locale.value === 'en' ? (en[zh] ?? zh) : zh
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  )
}

/**
 * 按数量选择英文单复数：中文始终用同一句，英文在 1 时用单数、其余用复数。
 * 例：tn('{n} 份简历', '{n} resume', '{n} resumes', n)
 */
export function tn(
  zh: string,
  one: string,
  many: string,
  count: number,
  params?: Record<string, string | number>,
): string {
  if (locale.value !== 'en') return t(zh, params)
  return t(count === 1 ? one : many, params)
}
