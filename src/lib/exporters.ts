import { getStorageConfig, isMobileRuntime, isTauriRuntime } from './storage'
import { t } from './i18n'
import { A4H, PAGE_PAD, PAGE_CONTENT_H } from './pdf/measure'

export type ExportKind = 'pdf' | 'png'

export interface ExportResult {
  name: string
  mime: string
  bytes: Uint8Array
  path?: string
}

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

/** 桌面写入导出目录；移动端保留应用内导出目录。 */
async function outputDir(): Promise<string> {
  const { join } = await import('@tauri-apps/api/path')
  if (isMobileRuntime()) {
    const { appDataDir } = await import('@tauri-apps/api/path')
    return join(await appDataDir(), 'exports')
  }
  const config = await getStorageConfig()
  if (config.exportDir) return config.exportDir
  const { downloadDir } = await import('@tauri-apps/api/path')
  return downloadDir()
}

/** 打开实际使用的导出目录：自定义目录走白名单校验，默认目录直接用系统下载夹 */
export async function revealExportDirectory(): Promise<void> {
  if (!isTauriRuntime()) throw new Error(t('浏览器预览无法打开导出目录'))
  const dir = await outputDir()
  const config = await getStorageConfig()
  if (config.exportDir) {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('reveal_data_directory', { directory: dir })
    return
  }
  const { openPath } = await import('@tauri-apps/plugin-opener')
  await openPath(dir)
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
  if (!width || !height) throw new Error(t('预览内容为空，无法导出'))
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

const PDF_FONT_URL = '/fonts/SourceHanSansSC-Regular.ttf'
let pdfFontBytes: Promise<Uint8Array> | null = null

function loadPdfFont(): Promise<Uint8Array> {
  if (!pdfFontBytes) {
    pdfFontBytes = fetch(PDF_FONT_URL)
      .then((res) => {
        if (!res.ok) throw new Error(t('PDF 字体加载失败：{status}', { status: res.status }))
        return res.arrayBuffer()
      })
      .then((buf) => new Uint8Array(buf))
      .catch((error) => {
        pdfFontBytes = null
        throw error
      })
  }
  return pdfFontBytes
}

/** PDF 分页前处理：标题与后文保持同页；正文块不整体禁止拆分，避免被推到下一页留下大片空白 */
export function preparePdfDocument(docEl: HTMLElement): void {
  docEl.querySelectorAll('.r-section-h, .r-entry-header').forEach((heading) => {
    if (heading instanceof HTMLElement) heading.style.setProperty('break-after', 'avoid')
  })
}

/**
 * 矢量 PDF：dompdf.js 读取离屏 DOM 布局，在 Web Worker + WASM 中生成可直接
 * 选中/搜索文本的 PDF。中文字体显式嵌入，避免依赖系统字体导致方框字。
 */
export async function exportResumePdf(
  sourceEl: HTMLElement,
  filename: string,
  options: { open?: boolean } = {},
): Promise<ExportResult> {
  const clone = offscreenClone(sourceEl)
  try {
    const docEl = clone.querySelector('.resume-doc') as HTMLElement | null
    if (!docEl) throw new Error(t('未找到简历内容'))
    await waitForResumeAssets(clone)
    const marginPx = parseFloat(getComputedStyle(clone).paddingTop) || 0
    const fontBytes = await loadPdfFont()

    // 标题与其后内容保持同页；正文允许按行自然跨页，避免大块内容被整体推到
    // 下一页、在标题下留下大片空白
    preparePdfDocument(docEl)

    // 预览每页底部预留 PAGE_BREATH，dompdf 没有；把它补进下边距，
    // 使可用高度与预览一致，避免标题被单独挤进页底导致切点漂移
    const breath = A4H - 2 * PAGE_PAD - PAGE_CONTENT_H
    const side = marginPx * 0.75
    const bottom = (marginPx + breath) * 0.75

    const { renderToBytes } = await import('dompdf.js')
    const bytes = await renderToBytes(docEl, {
      format: 'a4',
      pagination: true,
      marginPt: [side, side, bottom, side],
      backgroundColor: '#ffffff',
      compress: true,
      // dompdf 默认页眉页脚各占 50px，会压缩正文可用高度、挤多一页并输出不需要的页码
      pageConfig: () => null,
      paginationRules: { keepHeadingsWithNext: true },
      langFontConfig: [{ fontFamily: 'Source Han Sans SC', fontBytes, isDefault: true }],
    })
    return await saveBytes(bytes, filename, 'application/pdf', options)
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
