import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

const { mcpConfig, mcpEndpoint } = await import('../src/lib/mcp')

describe('MCP 配置生成', () => {
  it('生成 endpoint 与三种客户端配置', () => {
    const status = { url: null, port: 9127 }
    expect(mcpEndpoint(status)).toBe('http://127.0.0.1:9127/mcp')
    expect(mcpConfig('claude', mcpEndpoint(status))).toBe(
      'claude mcp add yresume --transport http "http://127.0.0.1:9127/mcp"',
    )
    expect(mcpConfig('codex', mcpEndpoint(status))).toBe(
      'codex mcp add yresume --transport http "http://127.0.0.1:9127/mcp"',
    )
    expect(mcpConfig('manual', mcpEndpoint(status))).toBe(
      '{"mcpServers":{"yresume":{"type":"http","url":"http://127.0.0.1:9127/mcp"}}}',
    )
  })

  it('服务运行中优先使用 Rust 返回的 URL', () => {
    expect(mcpEndpoint({ url: 'http://127.0.0.1:9200/mcp', port: 9127 })).toBe(
      'http://127.0.0.1:9200/mcp',
    )
  })
})
