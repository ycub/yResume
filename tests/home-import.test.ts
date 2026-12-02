import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import Index from '../src/pages/index.vue'

const RouterLinkStub = defineComponent({
  props: ['to'],
  setup(_, { slots }) {
    return () => h('a', slots.default?.())
  },
})

const repo = vi.hoisted(() => ({
  listResumes: vi.fn(async () => []),
  importResume: vi.fn(async (id: string) => id),
  deleteResume: vi.fn(),
  createResume: vi.fn(),
  renameResume: vi.fn(),
  resumeFileNameError: vi.fn(() => null),
  seedIfEmpty: vi.fn(async () => {}),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('../src/lib/resume-repo', () => repo)
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@ui-sdk/vue/toast', () => ({ toast }))

function mountHome() {
  return mount(Index, {
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

async function setFiles(
  wrapper: ReturnType<typeof mountHome>,
  files: Array<{ content: string; name: string }>,
) {
  const input = wrapper.find('input[type="file"]')
  const fileObjects = files.map(({ content, name }) => {
    const file = new File([content], name, { type: 'application/json' })
    if (typeof file.text !== 'function') {
      Object.defineProperty(file, 'text', { value: async () => content })
    }
    return file
  })
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: fileObjects,
  })
  await input.trigger('change')
  await flushPromises()
}

describe('首页多文件导入', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    repo.importResume.mockClear()
    toast.success.mockClear()
    toast.error.mockClear()
  })

  it('一次导入多个 JSON 文件及其中的数组条目', async () => {
    const wrapper = mountHome()
    await flushPromises()
    await setFiles(wrapper, [
      { content: JSON.stringify({ name: 'A' }), name: 'a.json' },
      { content: JSON.stringify([{ name: 'B' }, { name: 'C' }]), name: 'b.json' },
    ])

    expect(repo.importResume.mock.calls.map(([id]) => id)).toEqual(['a', 'B', 'C'])
    expect(toast.success).toHaveBeenCalledWith('已导入 3 份简历', expect.anything())
    wrapper.unmount()
  })

  it('单个文件解析失败不影响其他文件', async () => {
    const wrapper = mountHome()
    await flushPromises()
    await setFiles(wrapper, [
      { content: '{invalid', name: 'bad.json' },
      { content: JSON.stringify({ name: 'Good' }), name: 'good.json' },
    ])

    expect(repo.importResume).toHaveBeenCalledTimes(1)
    expect(repo.importResume).toHaveBeenCalledWith('good', expect.anything())
    expect(toast.success).toHaveBeenCalledWith('已导入 1 份简历', expect.anything())
    expect(toast.error).toHaveBeenCalledWith('1 个文件导入失败：bad.json', expect.anything())
    wrapper.unmount()
  })
})
