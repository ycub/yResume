import { describe, expect, it } from 'vite-plus/test'
import { mergeKeepWithNext, paginate } from '../src/lib/pagination'

describe('mergeKeepWithNext', () => {
  it('标题与紧随的内容合并为一个原子块', () => {
    const blocks = [
      { top: 0, bottom: 100 },
      { top: 100, bottom: 140, keepWithNext: true },
      { top: 140, bottom: 500 },
      { top: 500, bottom: 800 },
    ]
    expect(mergeKeepWithNext(blocks)).toEqual([
      { top: 0, bottom: 100 },
      { top: 100, bottom: 500 },
      { top: 500, bottom: 800 },
    ])
  })

  it('标题只与紧邻的一块合并，原子块不会越滚越大', () => {
    const blocks = [
      { top: 0, bottom: 40, keepWithNext: true },
      { top: 40, bottom: 80, keepWithNext: true },
      { top: 80, bottom: 300 },
    ]
    expect(mergeKeepWithNext(blocks)).toEqual([
      { top: 0, bottom: 80 },
      { top: 80, bottom: 300 },
    ])
  })

  it('不合并并排（top 重叠）的块', () => {
    const blocks = [
      { top: 0, bottom: 40, keepWithNext: true },
      { top: 0, bottom: 600 },
    ]
    expect(mergeKeepWithNext(blocks)).toHaveLength(2)
  })

  it('不合并距离过远的块', () => {
    const blocks = [
      { top: 0, bottom: 40, keepWithNext: true },
      { top: 400, bottom: 600 },
    ]
    expect(mergeKeepWithNext(blocks)).toHaveLength(2)
  })
})

describe('paginate', () => {
  it('切点落在块边界而不是固定页高', () => {
    const blocks = [
      { top: 0, bottom: 200 },
      { top: 200, bottom: 700 },
      { top: 700, bottom: 1200 },
    ]
    expect(paginate(blocks, 1300, 1000)).toEqual([
      { start: 0, end: 700 },
      { start: 700, end: 1300 },
    ])
  })

  it('标题合并后不会被单独留在页尾', () => {
    const blocks = [
      { top: 0, bottom: 900 },
      { top: 900, bottom: 940, keepWithNext: true },
      { top: 940, bottom: 1300 },
    ]
    expect(paginate(mergeKeepWithNext(blocks), 1300, 1000)).toEqual([
      { start: 0, end: 900 },
      { start: 900, end: 1300 },
    ])
  })

  it('细化到条目时可把前几个条目留在上一页', () => {
    // 整块 section 视角会在 0 之后直接换页；按条目拆则能填到 960
    const blocks = [
      { top: 0, bottom: 200 },
      { top: 200, bottom: 600 },
      { top: 600, bottom: 960 },
      { top: 960, bottom: 1300 },
    ]
    expect(paginate(blocks, 1300, 1000)).toEqual([
      { start: 0, end: 960 },
      { start: 960, end: 1300 },
    ])
  })

  it('文本行级分块把页尾留白压到一行以内', () => {
    // 每 25px 一个文本行：切点可以精确落在 1000，不留空白
    const lines = Array.from({ length: 52 }, (_, i) => ({
      top: i * 25,
      bottom: (i + 1) * 25,
    }))
    expect(paginate(lines, 1300, 1000)).toEqual([
      { start: 0, end: 1000 },
      { start: 1000, end: 1300 },
    ])
  })

  it('单个超高块按页高兜底硬切', () => {
    expect(paginate([{ top: 0, bottom: 2300 }], 2300, 1000)).toEqual([
      { start: 0, end: 1000 },
      { start: 1000, end: 2000 },
      { start: 2000, end: 2300 },
    ])
  })

  it('异常块也不会产生高于一页的切片（避免浏览器拆出空白页）', () => {
    // 一个超高原子块会让旧算法的游标跳过后面的块，切点被推到 2100 → 单页高 2100px
    const blocks = [
      { top: 0, bottom: 100 },
      { top: 100, bottom: 3000 },
      { top: 2100, bottom: 2140 },
    ]
    const slices = paginate(blocks, 2300, 1000)
    expect(slices.length).toBeGreaterThan(0)
    expect(slices.every((s) => s.end - s.start <= 1000)).toBe(true)
    expect(slices[0]).toEqual({ start: 0, end: 1000 })
    expect(slices[slices.length - 1].end).toBe(2300)
    // 切片连续、不重叠、不丢内容
    for (let i = 1; i < slices.length; i++) expect(slices[i].start).toBe(slices[i - 1].end)
  })

  it('尾部碎片并进上一页，不多出一张几乎空白的纸', () => {
    // 目标页高 990、物理上限 1000：最后 10px 并进上一页后仍是 1000px
    expect(paginate([], 1990, 990, 1000)).toEqual([
      { start: 0, end: 990 },
      { start: 990, end: 1990 },
    ])
  })

  it('没有块时退化为按页高切分', () => {
    expect(paginate([], 1300, 1000)).toEqual([
      { start: 0, end: 1000 },
      { start: 1000, end: 1300 },
    ])
  })
})
