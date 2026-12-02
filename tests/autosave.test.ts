import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { useAutosave } from '../src/composables/useAutosave'
import { normalizeResume } from '../src/lib/resume-model'
import { putResume } from '../src/lib/resume-repo'

vi.mock('../src/lib/resume-repo', () => ({ putResume: vi.fn() }))

const putResumeMock = vi.mocked(putResume)

function mountAutosave() {
  const data = ref(normalizeResume({ name: '张三' }))
  const wrapper = mount(
    defineComponent({
      setup() {
        const autosave = useAutosave({ id: 'default', data })
        return { autosave, data }
      },
      template: '<div />',
    }),
  )
  return { wrapper, data, autosave: wrapper.vm.autosave }
}

afterEach(() => {
  vi.useRealTimers()
  putResumeMock.mockReset()
})

describe('自动保存', () => {
  it('写入失败时返回拒绝并显示错误，不伪装成已保存', async () => {
    putResumeMock.mockRejectedValueOnce(new Error('磁盘已满'))
    const { wrapper, data, autosave } = mountAutosave()
    data.value.name = '李四'

    await expect(autosave.saveNow()).rejects.toThrow('磁盘已满')
    expect(autosave.status.value).toBe('error')
    expect(autosave.statusText.value).toContain('磁盘已满')
    wrapper.unmount()
  })

  it('保存期间继续编辑会在本次写入完成后补存最新内容', async () => {
    vi.useFakeTimers()
    let finish!: () => void
    putResumeMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const { wrapper, data, autosave } = mountAutosave()
    data.value.name = '第一次修改'
    const saving = autosave.saveNow()
    for (let index = 0; index < 5; index++) await Promise.resolve()
    data.value.name = '第二次修改'
    finish()
    await saving

    expect(autosave.status.value).toBe('dirty')
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()
    expect(putResumeMock).toHaveBeenCalledTimes(2)
    expect(putResumeMock.mock.calls[1][1].name).toBe('第二次修改')
    expect(autosave.status.value).toBe('saved')
    wrapper.unmount()
  })

  it('离开前 flush 会等待所有脏数据落盘', async () => {
    const { wrapper, data, autosave } = mountAutosave()
    data.value.name = '最终姓名'
    await autosave.saveNow()
    await nextTick()
    expect(putResumeMock).toHaveBeenCalledTimes(1)
    expect(putResumeMock.mock.calls[0][1].name).toBe('最终姓名')
    wrapper.unmount()
  })
})
