import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createAgent } from '@ui-sdk/vue/agent'
import Index from '../src/pages/index.vue'

const repo = vi.hoisted(() => {
  const records = [
    { id: '后端开发', role: '后端工程师', template: 'classic', mtime: 1000 },
    { id: 'AI开发实习生', role: 'AI实习生', template: 'classic', mtime: 3000 },
    { id: '数据开发', role: '数据工程师', template: 'classic', mtime: 2000 },
  ]
  return {
    records,
    listResumes: vi.fn(async () => records.slice()),
    importResume: vi.fn(),
    deleteResume: vi.fn(),
    createResume: vi.fn(),
    renameResume: vi.fn(),
    resumeFileNameError: () => null,
    seedIfEmpty: vi.fn(async () => {}),
  }
})

vi.mock('../src/lib/resume-repo', () => repo)
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@ui-sdk/vue/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

if (!Element.prototype.checkVisibility) {
  Element.prototype.checkVisibility = () => true
}
if (!Element.prototype.getClientRects) {
  Element.prototype.getClientRects =
    (() => []) as unknown as typeof Element.prototype.getClientRects
}

function mountHome() {
  return mount(Index, { attachTo: document.body })
}

function cardTitles(w: ReturnType<typeof mountHome>) {
  return w.findAll('h2').map((h) => h.text())
}

describe('首页搜索与排序', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('默认按最近更新排序，搜索同时匹配名称和岗位', async () => {
    const w = mountHome()
    await flushPromises()
    expect(cardTitles(w)[0]).toBe('AI开发实习生')

    const search = w.find('input[aria-label="搜索简历"]')
    await search.setValue('数据')
    await nextTick()
    expect(cardTitles(w)).toEqual(['数据开发'])
    expect(w.text()).toContain('显示 1 / 3')

    await search.setValue('AI实习生')
    await nextTick()
    expect(cardTitles(w)).toEqual(['AI开发实习生'])

    const clear = w.find('button[aria-label="清空关键词"]')
    expect(clear.exists()).toBe(true)
    await clear.trigger('click')
    await nextTick()
    expect(cardTitles(w)).toHaveLength(3)
    w.unmount()
  })

  it('手动刷新会重新读取简历列表', async () => {
    const w = mountHome()
    await flushPromises()
    const before = repo.listResumes.mock.calls.length
    const refresh = w.find('button[aria-label="刷新列表"]')
    expect(refresh.exists()).toBe(true)
    await refresh.trigger('click')
    await flushPromises()
    expect(repo.listResumes.mock.calls.length).toBe(before + 1)
    w.unmount()
  })

  it('名称排序生效，卡片标题完整换行不截断', async () => {
    const w = mountHome()
    await flushPromises()
    const select = w.find('select[aria-label="排序方式"]')
    await select.setValue('name')
    await nextTick()
    const expected = [...repo.records]
      .sort((a, b) => a.id.localeCompare(b.id, 'zh-CN'))
      .map((r) => r.id)
    expect(cardTitles(w)).toEqual(expected)
    expect(w.find('h2').classes()).not.toContain('truncate')
    w.unmount()
  })

  it('批量管理用图标按钮完成全选、删除与退出', async () => {
    const w = mountHome()
    await flushPromises()

    await w.find('button[aria-label="批量管理"]').trigger('click')
    await nextTick()
    const group = w.find('header [role="group"][aria-label="批量操作"]')
    expect(group.exists()).toBe(true)
    const groupButtons = group.findAll('button')
    expect(groupButtons[groupButtons.length - 1]?.attributes('aria-label')).toBe('退出批量管理')
    expect(w.find('button[aria-label="全选"]').exists()).toBe(true)
    expect(w.find('button[aria-label="批量删除"]').attributes('disabled')).toBeDefined()
    expect(w.text()).toContain('已选 0 份')
    expect(w.text()).not.toContain('未选择')

    await w.find('button[aria-label="全选"]').trigger('click')
    await nextTick()
    expect(w.find('button[aria-label="取消全选"]').exists()).toBe(true)
    expect(w.text()).toContain('已选 3 份')
    expect(w.find('button[aria-label="批量删除"]').attributes('disabled')).toBeUndefined()

    await w.find('button[aria-label="退出批量管理"]').trigger('click')
    await nextTick()
    expect(w.find('[role="group"][aria-label="批量操作"]').exists()).toBe(false)
    w.unmount()
  })

  it('批量管理可按 Escape 退出', async () => {
    const w = mountHome()
    await flushPromises()
    await w.find('button[aria-label="批量管理"]').trigger('click')
    await nextTick()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(w.find('[role="group"][aria-label="批量操作"]').exists()).toBe(false)
    w.unmount()
  })

  it('关键控件都有名称，agent 可以直接搜索', async () => {
    const w = mountHome()
    await flushPromises()
    const agent = createAgent()
    const labels = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== 'more')
      .map((entry) => entry.label)
    for (const label of [
      '新建简历',
      '导入 JSON',
      '批量管理',
      '搜索简历',
      '刷新列表',
      '打开 AI开发实习生',
      '重命名 AI开发实习生',
      '复制 AI开发实习生',
      '删除 AI开发实习生',
    ]) {
      expect(labels, `${label} 缺少可访问名称`).toContain(label)
    }
    const result = await agent.act({
      steps: [{ ref: '搜索简历', action: 'setValue', args: ['数据'] }],
    })
    expect(result.error).toBeUndefined()
    expect(result.ok).toBe(true)
    await nextTick()
    expect(cardTitles(w)).toEqual(['数据开发'])
    w.unmount()
  })
})
