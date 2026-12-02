export interface SelectOption {
  value: string | number
  label: string
  /** 逐项样式，例如字体下拉里用各自的字体预览 */
  style?: Record<string, string>
}

/** 把 [12, 13] 这类数值清单 + 单位转成下拉选项 */
export function numberOptions(list: readonly number[], unit = ''): SelectOption[] {
  return list.map((n) => ({ value: n, label: `${n}${unit}` }))
}
