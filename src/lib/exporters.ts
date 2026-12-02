import { isMobileRuntime, isTauriRuntime } from './storage'
import { A4W, A4H, PAGE_PAD, PAGE_CONTENT_H, computeDocSlices } from './pdf/measure'

export type ExportKind = 'pdf' | 'png'

export interface ExportResult {
  name: string
  mime: string
  bytes: Uint8Array
  path?: string
}

// 与预览分页保持一致的页内容高度（默认 16mm 边距时为 990）
const PAGE_BREATH = A4H - 2 * PAGE_PAD - PAGE_CONTENT_H
// A4 在 PDF 里的点尺寸（72dpi）
const A4_PT_W = 595.28
const A4_PT_H = 841.89

/** 去掉文件系统非法字符，连续空白折叠为一个空格 */
export function sanitizeFilenamePart(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 文件名基干：导入和交付导出共用简历文件名 */
export function exportBaseName(fileName: string): string {
  const base = sanitizeFilenamePart(String(fileName || '').replace(/\.(pdf|png|json|md)$/i, ''))
  return base || 'resume'
}

function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function outputFilename(filename: string): string {
  return sanitizeFilenamePart(filename) || 'resume'
}

/** 桌面写入下载目录；移动端保留应用内导出目录。 */
async function outputDir(): Promise<string> {
  const { join } = await import('@tauri-apps/api/path')
  if (isMobileRuntime()) {
    const { appDataDir } = await import('@tauri-apps/api/path')
    return join(await appDataDir(), 'yResume', 'exports')
  }
  const { downloadDir } = await import('@tauri-apps/api/path')
  return downloadDir()
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

async function saveBytes(
  bytes: Uint8Array,
  filename: string,
  mime: string,
  options: { open?: boolean } = {},
): Promise<ExportResult> {
  const requestedName = outputFilename(filename)
  let name = requestedName
  const buffer = toArrayBuffer(bytes)

  if (!isTauriRuntime()) {
    triggerDownload(URL.createObjectURL(new Blob([buffer], { type: mime })), name)
    return { name, mime, bytes }
  }

  const { mkdir, writeFile, exists } = await import('@tauri-apps/plugin-fs')
  const { join } = await import('@tauri-apps/api/path')
  const targetDir = await outputDir()
  await mkdir(targetDir, { recursive: true })
  let path = await join(targetDir, name)
  if (await exists(path)) {
    const dot = name.lastIndexOf('.')
    const stem = dot > 0 ? name.slice(0, dot) : name
    const extension = dot > 0 ? name.slice(dot) : ''
    let index = 2
    do {
      name = `${stem}-${index++}${extension}`
      path = await join(targetDir, name)
    } while (await exists(path))
  }
  await writeFile(path, bytes)

  if (options.open && !isMobileRuntime()) {
    const { openPath } = await import('@tauri-apps/plugin-opener')
    await openPath(path)
  }
  return { name, mime, bytes, path }
}

/**
 * 克隆预览源节点到离屏容器：分页模式下源节点 visibility:hidden、窄屏下预览
 * display:none，且源节点带缩放 transform，直接操作原节点会空白或变形。
 * 克隆脱离原父级后按 794px 原始宽度重新布局，供截图 / 分页测量使用。
 */
function offscreenClone(sourceEl: HTMLElement): HTMLElement {
  const clone = sourceEl.cloneNode(true) as HTMLElement
  clone.style.transform = 'none'
  clone.style.position = 'fixed'
  clone.style.left = '-10000px'
  clone.style.top = '0'
  clone.style.margin = '0'
  clone.style.visibility = 'visible'
  clone.style.boxShadow = 'none'
  clone.style.pointerEvents = 'none'
  document.body.appendChild(clone)
  return clone
}

export async function waitForResumeAssets(root: HTMLElement): Promise<void> {
  if (document.fonts?.ready) await document.fonts.ready
  const pending = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete)
  await Promise.all(pending.map((img) => img.decode().catch(() => {})))
}

async function renderClone(clone: HTMLElement, pixelRatio: number): Promise<HTMLCanvasElement> {
  const width = clone.offsetWidth
  const height = clone.offsetHeight
  if (!width || !height) throw new Error('预览内容为空，无法导出')
  const { toCanvas } = await import('html-to-image')
  await waitForResumeAssets(clone)
  return toCanvas(clone, {
    backgroundColor: '#ffffff',
    cacheBust: true,
    width,
    height,
    pixelRatio,
    style: { position: 'static', left: '0', top: '0', transform: 'none' },
  })
}

export async function exportResumePng(
  sourceEl: HTMLElement,
  filename: string,
  options: { open?: boolean } = {},
): Promise<ExportResult> {
  const clone = offscreenClone(sourceEl)
  try {
    const canvas = await renderClone(clone, 2)
    return await saveBytes(
      dataUrlToBytes(canvas.toDataURL('image/png')),
      filename,
      'image/png',
      options,
    )
  } finally {
    clone.remove()
  }
}

/**
 * 光栅化 PDF：整页渲染成一张图，再按预览同一组切片裁进 A4 页并拼成 PDF。
 * 跨桌面/移动一致、离线、无需打印对话框；代价是文字不可选、不可搜索。
 */
export async function exportResumePdf(
  sourceEl: HTMLElement,
  filename: string,
  options: { open?: boolean } = {},
): Promise<ExportResult> {
  const clone = offscreenClone(sourceEl)
  try {
    const docEl = clone.querySelector('.resume-doc') as HTMLElement | null
    if (!docEl) throw new Error('未找到简历内容')
    const marginPx = parseFloat(getComputedStyle(clone).paddingTop) || 0
    const docH = docEl.offsetHeight
    const pageContentH = Math.max(200, A4H - 2 * marginPx - PAGE_BREATH)
    let slices = computeDocSlices(docEl, 1, docH, pageContentH, pageContentH + 10)
    if (!slices.length) slices = [{ start: 0, end: docH }]

    const ratio = Math.max(2, Math.min(3, Math.round(window.devicePixelRatio || 1)))
    const src = await renderClone(clone, ratio)
    const { PDFDocument } = await import('pdf-lib')
    const pdf = await PDFDocument.create()
    const pageW = Math.round(A4W * ratio)
    const pageH = Math.round(A4H * ratio)

    for (const { start, end } of slices) {
      const canvas = document.createElement('canvas')
      canvas.width = pageW
      canvas.height = pageH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('无法创建画布')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, pageW, pageH)
      // 源图顶部含 marginPx 内边距，切片坐标是正文坐标，需加上边距再缩放
      const sy = (marginPx + start) * ratio
      const sh = Math.max(1, (end - start) * ratio)
      ctx.drawImage(src, 0, sy, A4W * ratio, sh, 0, marginPx * ratio, A4W * ratio, sh)
      const img = await pdf.embedJpg(dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92)))
      pdf.addPage([A4_PT_W, A4_PT_H]).drawImage(img, {
        x: 0,
        y: 0,
        width: A4_PT_W,
        height: A4_PT_H,
      })
    }

    return await saveBytes(await pdf.save(), filename, 'application/pdf', options)
  } finally {
    clone.remove()
  }
}

export async function openExport(result: ExportResult): Promise<void> {
  if (!result.path) {
    triggerDownload(
      URL.createObjectURL(new Blob([toArrayBuffer(result.bytes)], { type: result.mime })),
      result.name,
    )
    return
  }
  const { openPath } = await import('@tauri-apps/plugin-opener')
  await openPath(result.path)
}
