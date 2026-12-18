import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { flushPromises, mount } from '@vue/test-utils'
import SettingsDrawer from '../src/components/settings/SettingsDrawer.vue'
import { setLocale } from '../src/lib/i18n'

const storage = vi.hoisted(() => ({
  config: {
    schemaVersion: 1 as const,
    dataDir: 'C:\\Users\\example\\AppData\\Roaming\\ycub\\yResume',
    exportDir: '',
    masterResumeId: '',
    dataMigrated: true,
  },
}))

vi.mock('~/lib/storage', () => ({
  getStorageConfig: async () => ({ ...storage.config }),
  updateStorageConfig: vi.fn(async () => ({ ...storage.config })),
  allowDataDirectory: vi.fn(async (dir: string) => dir),
  pickDirectory: vi.fn(async () => 'D:\\新目录'),
  openDirectory: vi.fn(async () => {}),
  isDesktopRuntime: () => true,
}))
vi.mock('~/lib/resume-repo', () => ({ setDataDirectory: vi.fn(async () => {}) }))
vi.mock('~/lib/mcp', () => ({
  getMcpStatus: async () => ({
    enabled: false,
    running: false,
    port: 9527,
    url: null,
    error: null,
  }),
  setMcpEnabled: vi.fn(async () => ({
    enabled: true,
    running: true,
    port: 9527,
    url: 'http://127.0.0.1:9527/mcp',
    error: null,
  })),
  setMcpPort: vi.fn(async () => ({
    enabled: false,
    running: false,
    port: 9527,
    url: null,
    error: null,
  })),
  mcpEndpoint: (state: { url: string | null; port: number }) =>
    state.url ?? `http://127.0.0.1:${state.port}/mcp`,
  mcpConfig: (client: string, url: string) => `${client}:${url}`,
  MCP_CLIENTS: [{ value: 'claude', label: 'Claude Code' }],
}))
vi.mock('@ui-sdk/vue/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

if (!Element.prototype.checkVisibility) {
  Element.prototype.checkVisibility = () => true
}
if (!Element.prototype.getClientRects) {
  Element.prototype.getClientRects =
    (() => []) as unknown as typeof Element.prototype.getClientRects
}

function mountDrawer() {
  return mount(SettingsDrawer, { props: { open: true }, attachTo: document.body })
}

describe('设置侧边栏', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => {}) },
      configurable: true,
    })
  })
  afterEach(() => setLocale('zh'))

  it('以右侧抽屉呈现，含 MCP、数据目录与导出目录', async () => {
    const w = mountDrawer()
    await flushPromises()

    const content = document.querySelector('[data-slot="drawer-content"]')
    expect(content, '抽屉内容缺失').toBeTruthy()
    expect(content!.getAttribute('data-side')).toBe('right')

    const text = document.body.textContent ?? ''
    expect(text).toContain('MCP 服务')
    expect(text).toContain('数据目录')
    expect(text).toContain('导出目录')
    w.unmount()
  })

  it('目录以可复制的纯文本展示，编辑入口是 square-pen', async () => {
    const w = mountDrawer()
    await flushPromises()

    const paths = document.querySelectorAll('.select-all')
    expect(paths.length).toBe(2)
    for (const el of paths) {
      expect(el.className).not.toMatch(/\bborder\b/)
    }
    for (const label of ['修改数据目录', '修改导出目录']) {
      const btn = document.querySelector(`button[aria-label="${label}"]`)
      expect(btn, `${label} 缺失`).toBeTruthy()
      expect(btn!.querySelector('svg')!.getAttribute('class')).toContain('lucide-square-pen')
    }
    expect(document.querySelector('button[aria-label="选择数据目录"]')).toBeNull()
    w.unmount()
  })

  it('点编辑后把选中目录写回展示', async () => {
    const w = mountDrawer()
    await flushPromises()
    ;(document.querySelector('button[aria-label="修改数据目录"]') as HTMLElement).click()
    await flushPromises()
    expect(document.body.textContent).toContain('D:\\新目录')
    w.unmount()
  })

  it('MCP 控件保留可访问名称', async () => {
    const w = mountDrawer()
    await flushPromises()

    expect(document.querySelector('[aria-label="启用 MCP 服务器"]')).toBeTruthy()
    expect(document.querySelector('input[aria-label="MCP 端口"]')).toBeTruthy()
    expect(document.querySelector('select[aria-label="MCP 客户端"]')).toBeTruthy()
    expect(document.querySelector('button[aria-label="复制配置"]')).toBeTruthy()
    w.unmount()
  })

  it('切换为 English 后侧栏文案变为英文', async () => {
    const w = mountDrawer()
    await flushPromises()

    const select = document.querySelector('select[aria-label="界面语言"]') as HTMLSelectElement
    select.value = 'en'
    select.dispatchEvent(new Event('change'))
    await flushPromises()

    const text = document.body.textContent ?? ''
    expect(document.documentElement.lang).toBe('en')
    expect(text).toContain('Language')
    expect(text).toContain('MCP server')
    expect(text).toContain('Storage')
    expect(text).toContain('Data folder')
    expect(text).not.toContain('数据目录')
    w.unmount()
  })
})
