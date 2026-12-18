import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createAgent } from '@ui-sdk/vue/agent'
import TitleBar from '../src/components/shell/TitleBar.vue'

const win = vi.hoisted(() => {
  let maximized = false
  return {
    get maximized() {
      return maximized
    },
    set maximized(value: boolean) {
      maximized = value
    },
    minimize: vi.fn(async () => {}),
    toggleMaximize: vi.fn(async () => {
      maximized = !maximized
    }),
    close: vi.fn(async () => {}),
    isMaximized: vi.fn(async () => maximized),
    onResized: vi.fn(async () => () => {}),
  }
})

vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => win }))
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn(async () => {}) }))

if (!Element.prototype.checkVisibility) {
  Element.prototype.checkVisibility = () => true
}

function mountBar() {
  return mount(TitleBar, { attachTo: document.body })
}

function menuTrigger(w: ReturnType<typeof mountBar>, label: string) {
  return w.findAll('button').find((b) => b.text().trim() === label)!
}

describe('自定义标题栏', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    win.maximized = false
    win.minimize.mockClear()
    win.toggleMaximize.mockClear()
    win.close.mockClear()
  })

  it('菜单在 agent 快照里有名称，窗口按钮在 DOM 中都有可访问名称', async () => {
    const w = mountBar()
    await nextTick()
    const agent = createAgent()
    const labels = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== 'more')
      .map((entry) => entry.label)
    for (const label of ['设置', '文件', '关于']) {
      expect(labels, `${label} 缺少可访问名称`).toContain(label)
    }
    for (const label of ['最小化', '最大化', '关闭']) {
      expect(w.find(`button[aria-label="${label}"]`).exists(), `${label} 按钮缺失`).toBe(true)
    }
    w.unmount()
  })

  it('窗口按钮调用对应窗口方法，最大化后切换为还原', async () => {
    const w = mountBar()
    await nextTick()
    await w.find('button[aria-label="最小化"]').trigger('click')
    expect(win.minimize).toHaveBeenCalledOnce()

    await w.find('button[aria-label="最大化"]').trigger('click')
    expect(win.toggleMaximize).toHaveBeenCalledOnce()
    await nextTick()
    expect(w.find('button[aria-label="还原"]').exists()).toBe(true)

    await w.find('button[aria-label="关闭"]').trigger('click')
    expect(win.close).toHaveBeenCalledOnce()
    w.unmount()
  })

  it('文件菜单只含新建与导入，触发对应事件', async () => {
    const w = mountBar()
    await nextTick()
    await menuTrigger(w, '文件').trigger('click')
    await nextTick()
    const items = w
      .findAll('[role="menuitem"]')
      .map((n) => n.text())
      .filter((text) => text !== '文件')
    expect(items).toEqual(['新建简历', '导入简历'])

    const click = async (text: string) => {
      await w
        .findAll('[role="menuitem"]')
        .find((n) => n.text() === text)!
        .trigger('click')
      await nextTick()
    }
    await click('新建简历')
    expect(w.emitted('create')).toBeTruthy()

    await menuTrigger(w, '文件').trigger('click')
    await nextTick()
    await click('导入简历')
    expect(w.emitted('import')).toBeTruthy()
    w.unmount()
  })

  it('关于直接打开关于弹窗，设置按钮触发设置事件', async () => {
    const w = mountBar()
    await nextTick()
    await menuTrigger(w, '关于').trigger('click')
    expect(w.emitted('about')).toBeTruthy()

    await w.find('button[aria-label="设置"]').trigger('click')
    expect(w.emitted('settings')).toBeTruthy()
    w.unmount()
  })
})
