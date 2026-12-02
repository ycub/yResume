import { toast as base } from '@ui-sdk/vue/toast'

/**
 * 统一的通知时长：成功类短一些，错误类留足阅读时间。
 * 默认 5 秒偏长，会挡住视线；这里按类型分别设置。
 */
const DURATION = { success: 2000, error: 3500, info: 2500, warning: 3000 } as const

type ToastArgs = Parameters<typeof base.success>
type ToastOptions = NonNullable<ToastArgs[1]>

function withDuration(
  fn: typeof base.success,
  duration: number,
  message: ToastArgs[0],
  options?: ToastOptions,
) {
  return fn(message, { duration, ...options })
}

export const toast = {
  success: (message: ToastArgs[0], options?: ToastOptions) =>
    withDuration(base.success, DURATION.success, message, options),
  error: (message: ToastArgs[0], options?: ToastOptions) =>
    withDuration(base.error, DURATION.error, message, options),
  info: (message: ToastArgs[0], options?: ToastOptions) =>
    withDuration(base.info, DURATION.info, message, options),
  warning: (message: ToastArgs[0], options?: ToastOptions) =>
    withDuration(base.warning, DURATION.warning, message, options),
  dismiss: (id?: string) => base.dismiss(id),
}
