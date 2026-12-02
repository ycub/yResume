import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { normalizeResume } from '../src/lib/resume-model'
import { deleteResume, putResume, seedIfEmpty } from '../src/lib/resume-repo'

vi.mock('idb-keyval', () => ({
  createStore: () => ({}),
  get: vi.fn(async () => undefined),
  set: vi.fn(async () => {}),
  del: vi.fn(async () => {}),
  entries: vi.fn(async () => []),
}))

const INIT_FLAG = 'yresume:initialized'

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).startsWith('/__resume-files')) {
      if (init?.method === 'DELETE' || init?.method === 'PUT') {
        return { ok: true, status: 204 }
      }
      return { ok: true, status: 200, json: async () => ({ files: [] }) }
    }
    return { ok: true, status: 200, json: async () => ({ name: '示例简历' }) }
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function seeded(): boolean {
  return fetchMock.mock.calls.some(([url]) => String(url).includes('/seed/'))
}

describe('示例简历使用占位内容', () => {
  it('public/seed/default.json 的姓名、学校、城市都是示例占位', async () => {
    const fs = await import('node:fs/promises')
    const path = await import('node:path')
    const text = await fs.readFile(path.resolve(process.cwd(), 'public/seed/default.json'), 'utf8')
    const seed = JSON.parse(text)
    expect(seed.name).toBe('张三')
    expect(seed.education[0].unit).toBe('XX 大学')
    expect(seed.experience[0].unit).toBe('XX 科技有限公司')
    const city = seed.infos.find((item: { label: string }) => item.label === '所在城市')
    expect(city?.value).toBe('杭州')
  })
})

describe('删空后不再回填示例', () => {
  it('删除过简历后，空目录也不会重新生成示例', async () => {
    await deleteResume('demo')
    expect(localStorage.getItem(INIT_FLAG)).toBe('1')

    fetchMock.mockClear()
    await seedIfEmpty()
    expect(seeded()).toBe(false)
  })

  it('保存过简历后同样不再回填', async () => {
    await putResume('demo', normalizeResume({ name: 'A' }))

    fetchMock.mockClear()
    await seedIfEmpty()
    expect(seeded()).toBe(false)
  })

  it('全新环境仍会生成示例', async () => {
    await seedIfEmpty()
    expect(seeded()).toBe(true)
  })
})
