import { mergeKeepWithNext, paginate, type Block, type Slice } from '../pagination'

export const A4W = 794
export const A4H = 1123
export const PAGE_PAD = 60
export const PAGE_CONTENT_H = 990
export const PAGE_HARD_MAX = 1000

// 图形 / 替换元素不可再拆，否则会钻进 SVG 内部的上百个图元
const ATOMIC_TAGS = new Set(['svg', 'canvas', 'img', 'picture', 'video', 'math', 'br', 'hr'])
// 标题不能单独留在页尾，需与紧随的内容同页
const KEEP_WITH_NEXT = ['r-section-h', 'r-entry-header']

function hasOwnText(el: Element) {
  return Array.from(el.childNodes).some(
    (n) => n.nodeType === 3 && (n.textContent || '').trim().length > 0,
  )
}

/**
 * 只有「自带文本」或不可拆的元素才是原子块，其余纯容器一律下钻。
 * 这样切点落在文本行之间而不是整个区块 / 条目边界：一页能一直填到接近页底，
 * 又因为不会下钻进带文本的元素，绝不会把一行文字切成两半。
 */
function isAtomic(el: Element) {
  if (ATOMIC_TAGS.has(el.tagName.toLowerCase())) return true
  if (el.children.length === 0) return true
  return hasOwnText(el)
}

/**
 * 长文本块用 Range.getClientRects() 取到每一行的矩形，让切点能落在段落内部的行间。
 * 浏览器不支持或矩形异常时返回空数组，调用方退回「整块」策略。
 */
function textLineRows(el: Element, docTop: number, s: number, top: number, height: number) {
  if (typeof document.createRange !== 'function') return []
  try {
    const range = document.createRange()
    range.selectNodeContents(el)
    const rects = Array.from(range.getClientRects())
    if (rects.length < 2 || rects.length > 200) return []
    const raw: Array<{ top: number; bottom: number }> = []
    for (const r of rects) {
      const t = (r.top - docTop) / s
      const b = (r.bottom - docTop) / s
      if (r.height <= 0 || t < top - 1 || b > top + height + 1) return []
      raw.push({ top: t, bottom: b })
    }
    raw.sort((a, b) => a.top - b.top)
    // 同一行里的多个 inline 片段 top 可能差几像素，聚成一行，避免切进文字里
    const rows: Array<{ top: number; bottom: number }> = []
    for (const r of raw) {
      const last = rows[rows.length - 1]
      if (last && r.top - last.top <= 4) last.bottom = Math.max(last.bottom, Math.round(r.bottom))
      else rows.push({ top: Math.round(r.top), bottom: Math.round(r.bottom) })
    }
    return rows.length > 1 ? rows : []
  } catch {
    return []
  }
}

/**
 * 收集可作为分页边界的文本行块。用 rect 差值除以 scale 还原未缩放坐标，
 * 因此缩放不影响分页点；标题的 keepWithNext 会继承给它的子元素。
 */
export function measureDocBlocks(doc: Element, scale: number): Block[] {
  if (!doc || !scale) return []
  const docTop = doc.getBoundingClientRect().top
  const out: Block[] = []
  const hasClass = (el: Element, names: string[]) =>
    names.some((name) => el.classList.contains(name))
  const walk = (el: Element, inheritedKeep: boolean) => {
    const r = el.getBoundingClientRect()
    const top = (r.top - docTop) / scale
    const height = r.height / scale
    if (height <= 0) return
    const keep = inheritedKeep || hasClass(el, KEEP_WITH_NEXT)
    if (!isAtomic(el)) {
      for (const child of Array.from(el.children)) walk(child, keep)
      return
    }
    const textLike = hasOwnText(el) && !ATOMIC_TAGS.has(el.tagName.toLowerCase())
    if (textLike && height > 40) {
      const rows = textLineRows(el, docTop, scale, top, height)
      if (rows.length) {
        for (const row of rows) out.push({ ...row, keepWithNext: keep })
        return
      }
    }
    out.push({ top, bottom: top + height, keepWithNext: keep })
  }
  for (const child of Array.from(doc.children)) walk(child, false)
  return out.sort((a, b) => a.top - b.top)
}

export function computeDocSlices(
  doc: Element,
  scale: number,
  contentH: number,
  pageContentH = PAGE_CONTENT_H,
  pageHardMax = PAGE_HARD_MAX,
): Slice[] {
  const blocks = mergeKeepWithNext(measureDocBlocks(doc, scale)).filter(
    (b) =>
      Number.isFinite(b.top) &&
      Number.isFinite(b.bottom) &&
      b.bottom > b.top &&
      b.top >= -2 &&
      b.top < contentH + 2,
  )
  return paginate(blocks, contentH, pageContentH, pageHardMax)
}
