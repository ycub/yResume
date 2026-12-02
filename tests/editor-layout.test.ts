import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import EditorLayout from '../src/components/editor/EditorLayout.vue'
import { useResumeEditor } from '../src/composables/useResumeEditor'
import { normalizeResume } from '../src/lib/resume-model'

const queries = new Map<string, MediaQueryList>()
let currentWidth = 1440

function installMatchMedia() {
  queries.clear()
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const mobile = query.includes('max-width: 767px')
      const tablet = query.includes('min-width: 768px') && query.includes('max-width: 1279px')
      const listeners = new Set<(event: MediaQueryListEvent) => void>()
      const media = {
        media: query,
        get matches() {
          return mobile
            ? currentWidth < 768
            : tablet
              ? currentWidth >= 768 && currentWidth < 1280
              : true
        },
        onchange: null,
        addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) =>
          listeners.add(listener),
        ),
        removeEventListener: vi.fn(
          (_type: string, listener: (event: MediaQueryListEvent) => void) =>
            listeners.delete(listener),
        ),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => {
          for (const listener of listeners)
            listener({ matches: media.matches, media: query } as MediaQueryListEvent)
          return true
        }),
      } as unknown as MediaQueryList
      queries.set(query, media)
      return media
    }),
  )
}

function setWidth(width: number) {
  currentWidth = width
  for (const media of queries.values()) {
    media.dispatchEvent(new Event('change'))
  }
}

function mountLayout() {
  const data = ref(normalizeResume({ name: '张三', skills: ['Vue'] }))
  const editor = useResumeEditor(data)
  const wrapper = mount(EditorLayout, {
    props: {
      data: data.value,
      editor,
      active: 'basics',
      title: '基本信息',
      leftCollapsed: false,
      rightCollapsed: false,
    },
  })
  return { wrapper, data }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('EditorLayout 响应式工作区', () => {
  it('桌面显示左栏、预览和右栏', () => {
    installMatchMedia()
    currentWidth = 1440
    const { wrapper } = mountLayout()
    expect(wrapper.find('[data-panel="left"]').exists()).toBe(true)
    expect(wrapper.find('[data-panel="right"]').exists()).toBe(true)
    expect(wrapper.find('main').classes()).toContain('xl:flex-row')
    expect(wrapper.find('[data-panel="preview"]').classes()).toContain('block')
    expect(wrapper.element.className).toContain('flex-row')
    wrapper.unmount()
  })

  it('平板使用工作区切换，不显示桌面右栏', async () => {
    installMatchMedia()
    currentWidth = 900
    const { wrapper } = mountLayout()
    expect(wrapper.find('[data-panel="left"]').exists()).toBe(true)
    expect(wrapper.find('[data-panel="right"]').exists()).toBe(false)
    expect(wrapper.find('[data-panel="edit"]').exists()).toBe(true)
    expect(wrapper.find('[data-panel="preview"]').classes()).toContain('hidden')

    await wrapper
      .findAll('button')
      .find((button) => button.text() === '预览')!
      .trigger('click')
    expect(wrapper.find('[data-panel="preview"]').classes()).toContain('block')
    expect(wrapper.find('[data-panel="edit"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('手机隐藏侧栏，使用底部三档导航', async () => {
    installMatchMedia()
    currentWidth = 390
    const { wrapper } = mountLayout()
    expect(wrapper.find('[data-panel="left"]').exists()).toBe(false)
    expect(wrapper.find('[data-panel="right"]').exists()).toBe(false)
    expect(wrapper.find('.mobile-view-nav').exists()).toBe(true)
    expect(wrapper.element.className).toContain('flex-col')
    expect(wrapper.find('main').classes()).toContain('min-h-0')
    expect(wrapper.element.lastElementChild).toBe(wrapper.find('.mobile-view-nav').element)
    expect(wrapper.find('[data-panel="edit"]').exists()).toBe(true)

    await wrapper
      .findAll('button')
      .find((button) => button.text() === '样式')!
      .trigger('click')
    expect(wrapper.find('[data-panel="style"]').exists()).toBe(true)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '预览')!
      .trigger('click')
    expect(wrapper.find('[data-panel="preview"]').classes()).toContain('block')
    wrapper.unmount()
  })

  it('断点变化时同步更新布局', async () => {
    installMatchMedia()
    currentWidth = 1440
    const { wrapper } = mountLayout()
    expect(wrapper.find('[data-panel="right"]').exists()).toBe(true)
    setWidth(900)
    await nextTick()
    await flushPromises()
    expect(wrapper.find('[data-panel="right"]').exists()).toBe(false)
    expect(wrapper.find('[data-panel="left"]').classes()).toContain('md:flex')
    wrapper.unmount()
  })

  it('右栏在空间不足时可收缩且裁掉横向溢出', () => {
    installMatchMedia()
    currentWidth = 1440
    const { wrapper } = mountLayout()
    const right = wrapper.find('[data-panel="right"]')
    expect(right.classes()).toContain('min-w-0')
    expect(right.classes()).toContain('overflow-x-hidden')
    expect(right.classes()).not.toContain('shrink-0')
    const left = wrapper.find('[data-panel="left"]')
    expect(left.classes()).toContain('overflow-x-hidden')
    wrapper.unmount()
  })
})
