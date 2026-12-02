export type Block = { top: number; bottom: number; keepWithNext?: boolean }
export type Slice = { start: number; end: number }

/**
 * 标题块要求与紧随其后的内容同页（对应 CSS 的 break-after: avoid）。
 * 合并成一个原子块后，分页时就不会出现孤立在页尾的标题。
 * 只合并紧邻的「一块」且不链式传播：原子块越大，装不下时页尾留白越大。
 * 并排布局（双栏模板）里 top 相近的块不是「下一个」，不参与合并。
 */
export function mergeKeepWithNext(blocks: Block[]): Block[] {
  const out: Block[] = []
  for (let i = 0; i < blocks.length; i++) {
    const cur = blocks[i]
    const next = blocks[i + 1]
    if (cur.keepWithNext && next && next.top >= cur.bottom - 2 && next.top <= cur.bottom + 120) {
      out.push({ top: cur.top, bottom: Math.max(cur.bottom, next.bottom) })
      i++
      continue
    }
    out.push({ top: cur.top, bottom: cur.bottom })
  }
  return out
}

/**
 * 逐页找切点：本页内第一个「跨过页底」的块，其上边界就是切点；没有则按页高硬切。
 *
 * 关键不变量：切点始终落在 (start, start + pageHeight] 内。一旦允许切点越过一页，
 * 生成的 .print-page 会高于物理纸张，浏览器会把它再拆成多张，产生空白页 / 内容残影。
 * 单个高于一页的块不参与切点选择（反正保不住，直接按页高硬切）。
 */
export function paginate(
  blocks: Block[],
  total: number,
  pageHeight: number,
  maxPageHeight = pageHeight,
): Slice[] {
  if (total <= 0) return []
  if (pageHeight <= 0) return [{ start: 0, end: total }]
  const sorted = blocks
    .filter(
      (b) =>
        Number.isFinite(b.top) &&
        Number.isFinite(b.bottom) &&
        b.bottom > b.top &&
        b.top >= 0 &&
        b.top < total,
    )
    .sort((a, b) => a.top - b.top)
  const result: Slice[] = []
  let start = 0
  while (start < total) {
    const ideal = Math.min(start + pageHeight, total)
    let cut = ideal
    for (const b of sorted) {
      if (b.top >= ideal) break
      if (b.bottom <= ideal || b.bottom - b.top > pageHeight) continue
      // 该块跨过页底且自身能放进一页 → 在它的上边界切，避免切断一行文字
      if (b.top > start) cut = b.top
      break
    }
    if (cut <= start) cut = ideal
    result.push({ start, end: cut })
    start = cut
  }
  if (!result.length) return [{ start: 0, end: Math.min(total, pageHeight) }]
  // 尾部碎片并进上一页（合并后仍不超过一页），避免多出一张几乎空白的纸
  const tail = result[result.length - 1]
  const prev = result[result.length - 2]
  if (
    prev &&
    tail &&
    tail.end - tail.start < Math.min(80, pageHeight * 0.1) &&
    tail.end - prev.start <= maxPageHeight
  ) {
    prev.end = tail.end
    result.pop()
  }
  return result
}
