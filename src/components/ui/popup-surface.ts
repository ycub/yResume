/** 弹窗与确认框共用的表面样式，保证两层弹层观感与动画一致 */
export const popupBackdropClass =
  'fixed inset-0 z-50 bg-black/50 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0'

export const popupPanelClass = [
  'fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[calc(100%-2rem)] flex-col gap-4 overflow-y-auto rounded-lg border border-border bg-background p-6 shadow-lg sm:max-w-lg',
  'transition-[opacity,scale] duration-150',
  'data-[starting-style]:scale-95 data-[starting-style]:opacity-0',
  'data-[ending-style]:scale-95 data-[ending-style]:opacity-0',
].join(' ')
