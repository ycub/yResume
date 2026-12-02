import { invoke } from '@tauri-apps/api/core'

export interface McpStatus {
  enabled: boolean
  running: boolean
  port: number
  url: string | null
  error: string | null
}

export type McpClient = 'claude' | 'codex' | 'manual'

export async function getMcpStatus(): Promise<McpStatus> {
  return invoke<McpStatus>('mcp_status')
}

export async function setMcpEnabled(enabled: boolean): Promise<McpStatus> {
  return invoke<McpStatus>('mcp_set_enabled', { enabled })
}

export async function setMcpPort(port: number): Promise<McpStatus> {
  return invoke<McpStatus>('mcp_set_port', { port })
}

export function mcpEndpoint(status: Pick<McpStatus, 'url' | 'port'>): string {
  return status.url ?? `http://127.0.0.1:${status.port}/mcp`
}

export function mcpConfig(client: McpClient, url: string): string {
  if (client === 'manual') {
    return `{"mcpServers":{"yresume":{"type":"http","url":"${url}"}}}`
  }
  const cli = client === 'claude' ? 'claude' : 'codex'
  return `${cli} mcp add yresume --transport http "${url}"`
}
