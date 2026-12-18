import { describe, expect, it, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import AboutDialog from '../src/components/settings/AboutDialog.vue'

vi.mock('~/lib/storage', () => ({ isDesktopRuntime: () => false }))

if (!Element.prototype.checkVisibility) {
  Element.prototype.checkVisibility = () => true
}

describe('关于弹窗', () => {
  it('展示版本、运行环境、技术栈与许可证', async () => {
    const w = mount(AboutDialog, { props: { open: true }, attachTo: document.body })
    await vi.waitFor(() => expect(w.text()).toContain('关于 yResume'))

    const text = w.text()
    expect(text).toContain('桌面简历编辑器')
    expect(text).toContain('版本')
    expect(text).toContain('运行环境')
    expect(text).toContain('浏览器预览')
    expect(text).toContain('Tauri 2')
    expect(text).toContain('MIT')
    expect(w.find('button[aria-label="打开 GitHub 仓库"]').exists()).toBe(true)
    w.unmount()
  })
})
