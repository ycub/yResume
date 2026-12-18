import { invoke } from '@tauri-apps/api/core'
import { t } from './i18n'

export interface McpStatus {
  enabled: boolean
  running: boolean
  port: number
  url: string | null
  error: string | null
}

export type McpClient =
  | 'claude'
  | 'codex'
  | 'cursor'
  | 'vscode'
  | 'windsurf'
  | 'opencode'
  | 'cherry'
  | 'generic'

/** label 用 getter 在读取时翻译，切换语言后渲染即可更新 */
export const MCP_CLIENTS: { value: McpClient; label: string }[] = [
  { value: 'claude', label: 'Claude Code' },
  { value: 'codex', label: 'Codex' },
  { value: 'cursor', label: 'Cursor' },
  { value: 'vscode', label: 'VS Code' },
  { value: 'windsurf', label: 'Windsurf' },
  { value: 'opencode', label: 'OpenCode' },
  { value: 'cherry', label: 'Cherry Studio' },
  {
    value: 'generic',
    get label() {
      return t('通用 JSON')
    },
  },
]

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

/** 各客户端对 Streamable HTTP 服务器的配置形状不同，按官方格式输出可直接粘贴 */
export function mcpConfig(client: McpClient, url: string): string {
  const server = httpServer(client, url)
  if (client === 'codex') {
    return `[mcp_servers.yresume]\nurl = "${url}"\n`
  }
  const root = client === 'vscode' ? 'servers' : client === 'opencode' ? 'mcp' : 'mcpServers'
  if (client === 'generic') return JSON.stringify({ yresume: server }, null, 2)
  return JSON.stringify({ [root]: { yresume: server } }, null, 2)
}

function httpServer(client: McpClient, url: string): Record<string, unknown> {
  switch (client) {
    case 'claude':
    case 'vscode':
      return { type: 'http', url }
    case 'windsurf':
      return { serverUrl: url }
    case 'opencode':
      return { type: 'remote', url, enabled: true, oauth: false }
    case 'cherry':
      return { type: 'streamableHttp', name: 'yresume', baseUrl: url }
    default:
      return { url }
  }
}
