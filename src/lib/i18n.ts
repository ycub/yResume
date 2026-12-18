/**
 * 界面文案插值：当前仅提供简体中文，保留 {key} 占位符替换。
 */
export function t(template: string, params?: Record<string, string | number>): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  )
}
