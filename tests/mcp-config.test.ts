import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

const { mcpConfig, mcpEndpoint, MCP_CLIENTS } = await import('../src/lib/mcp')

const url = 'http://127.0.0.1:9527/mcp'
const parse = (text: string) => JSON.parse(text)

describe('MCP 配置生成', () => {
  it('endpoint 优先用运行中的 URL', () => {
    expect(mcpEndpoint({ url: null, port: 9527 })).toBe(url)
    expect(mcpEndpoint({ url: 'http://127.0.0.1:9200/mcp', port: 9527 })).toBe(
      'http://127.0.0.1:9200/mcp',
    )
  })

  it('Claude Code / VS Code 用 type=http', () => {
    expect(parse(mcpConfig('claude', url))).toEqual({
      mcpServers: { yresume: { type: 'http', url } },
    })
    expect(parse(mcpConfig('vscode', url))).toEqual({ servers: { yresume: { type: 'http', url } } })
  })

  it('Cursor / 通用 JSON 只写 url', () => {
    expect(parse(mcpConfig('cursor', url))).toEqual({ mcpServers: { yresume: { url } } })
    expect(parse(mcpConfig('generic', url))).toEqual({ yresume: { url } })
  })

  it('Windsurf / OpenCode / Cherry Studio 各自字段', () => {
    expect(parse(mcpConfig('windsurf', url))).toEqual({
      mcpServers: { yresume: { serverUrl: url } },
    })
    expect(parse(mcpConfig('opencode', url))).toEqual({
      mcp: { yresume: { type: 'remote', url, enabled: true, oauth: false } },
    })
    expect(parse(mcpConfig('cherry', url))).toEqual({
      mcpServers: { yresume: { type: 'streamableHttp', name: 'yresume', baseUrl: url } },
    })
  })

  it('Codex 用 TOML', () => {
    const toml = mcpConfig('codex', url)
    expect(toml).toContain('[mcp_servers.yresume]')
    expect(toml).toContain(`url = "${url}"`)
  })

  it('每个客户端都能生成非空配置', () => {
    for (const { value } of MCP_CLIENTS) {
      expect(mcpConfig(value, url).length).toBeGreaterThan(10)
    }
  })
})
