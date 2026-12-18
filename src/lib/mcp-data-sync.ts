import { listen } from '@tauri-apps/api/event'

export type McpDataChange = {
  kind: 'resume' | 'master'
  action: 'create' | 'update' | 'delete' | 'set'
  id: string | null
}

/** 订阅 MCP 写入数据后的变更通知；返回取消订阅函数 */
export function onMcpDataChange(handler: (change: McpDataChange) => void): Promise<() => void> {
  return listen<McpDataChange>('mcp-data-changed', ({ payload }) => handler(payload))
}
