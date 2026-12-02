import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import Index from '../src/pages/index.vue'

const RouterLinkStub = defineComponent({
  props: ['to'],
  setup(_, { slots }) {
    return () => h('a', slots.default?.())
  },
})

const repo = vi.hoisted(() => {
  const records: { id: string; role: string; template: string; mtime: number }[] = []
  return {
    records,
    listResumes: vi.fn(async () => records.slice()),
    deleteResume: vi.fn(async (id: string) => {
      const i = records.findIndex((r) => r.id === id)
      if (i >= 0) records.splice(i, 1)
    }),
    createResume: vi.fn(async () => 'new'),
    importResume: vi.fn(),
    renameResume: vi.fn(),
    resumeFileNameError: () => null,
    seedIfEmpty: vi.fn(async () => {}),
  }
})

vi.mock('../src/lib/resume-repo', () => repo)
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@ui-sdk/vue/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function mountHome() {
  return mount(Index, {
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

function dialogAction(): HTMLButtonElement {
  const dialog = document.querySelector('[data-slot="alert-dialog-content"]')!
  return Array.from(dialog.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === '删除',
  ) as HTMLButtonElement
}

async function openDeleteDialog(w: ReturnType<typeof mountHome>) {
  const cardButton = w.findAll('button').find((b) => b.attributes('aria-label') === '删除 demo')!
  await cardButton.trigger('click')
  await nextTick()
  return dialogAction()
}

describe('首页删除简历', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    repo.records.splice(0, repo.records.length, {
      id: 'demo',
      role: '前端',
      template: 'classic',
      mtime: Date.now(),
    })
    repo.deleteResume.mockClear()
  })

  it('点击确认后真正删除，并关闭弹窗、刷新列表', async () => {
    const w = mountHome()
    await flushPromises()
    expect(w.text()).toContain('demo')

    const action = await openDeleteDialog(w)
    expect(action).toBeTruthy()
    action.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(repo.deleteResume).toHaveBeenCalledWith('demo')
    expect(repo.records).toHaveLength(0)
    expect(w.text()).not.toContain('demo')
    expect(document.querySelector('[data-slot="alert-dialog-content"]')).toBeNull()
    w.unmount()
  })

  it('删除失败时保留弹窗，可重试', async () => {
    repo.deleteResume.mockRejectedValueOnce(new Error('删除简历失败（HTTP 500）'))
    const w = mountHome()
    await flushPromises()

    const action = await openDeleteDialog(w)
    action.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()

    expect(repo.deleteResume).toHaveBeenCalledWith('demo')
    expect(w.text()).toContain('demo')
    expect(dialogAction()).toBeTruthy()
    w.unmount()
  })
})
