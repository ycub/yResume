// 删除 / 重命名期间临时抑制自动保存；仅当前页面生命周期有效，避免旧文件被写回。
const suppressed = new Set<string>()

export function isSaveSuppressed(id: string): boolean {
  return suppressed.has(id)
}

export function suppressSaves(ids: string[]): void {
  for (const id of ids) suppressed.add(id)
}

export function clearSuppressedSaves(ids: string[]): void {
  for (const id of ids) suppressed.delete(id)
}
