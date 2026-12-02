import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { flushPromises, mount } from '@vue/test-utils'
import { createAgent } from '@ui-sdk/vue/agent'
import McpSettingsDialog from '../src/components/settings/McpSettingsDialog.vue'

const lib = vi.hoisted(() => {
  const status = {
    enabled: false,
    running: false,
    port: 9127,
    url: null as string | null,
    error: null as string | null,
  }
  return {
    status,
    getMcpStatus: vi.fn(async () => ({ ...status })),
    setMcpEnabled: vi.fn(async (enabled: boolean) => ({
      ...status,
      enabled,
      running: enabled,
      url: enabled ? 'http://127.0.0.1:9127/mcp' : null,
    })),
    setMcpPort: vi.fn(async (port: number) => ({ ...status, port })),
    mcpEndpoint: (state: { url: string | null; port: number }) =>
      state.url ?? `http://127.0.0.1:${state.port}/mcp`,
    mcpConfig: (client: string, url: string) => `${client}:${url}`,
  }
})

vi.mock('~/lib/mcp', () => lib)
vi.mock('@ui-sdk/vue/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

if (!Element.prototype.checkVisibility) {
  Element.prototype.checkVisibility = () => true
}
if (!Element.prototype.getClientRects) {
  Element.prototype.getClientRects =
    (() => []) as unknown as typeof Element.prototype.getClientRects
}

describe('MCP 设置面板', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => {}) },
      configurable: true,
    })
  })

  it('agent 能找到并操作全部 MCP 控件', async () => {
    const w = mount(McpSettingsDialog, { props: { open: true }, attachTo: document.body })
    await flushPromises()

    const agent = createAgent()
    const entries = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more')
    for (const entry of entries) {
      expect(entry.label, `${entry.component} ${entry.ref} 缺少名称`).toBeTruthy()
    }
    const labels = entries.map((entry) => entry.label)
    for (const label of [
      '启用 MCP 服务器',
      '端口',
      '应用端口',
      'Claude Code',
      'Codex',
      'Manual',
      'MCP 配置',
      '复制配置',
    ]) {
      expect(labels, `${label} 不在快照中`).toContain(label)
    }

    const result = await agent.act({
      steps: [{ ref: '启用 MCP 服务器', action: 'setChecked', args: [true] }],
    })
    expect(result.ok).toBe(true)
    expect(result.error?.message).toBeUndefined()
    await flushPromises()
    expect(lib.setMcpEnabled).toHaveBeenCalledWith(true)

    w.unmount()
  })
})
