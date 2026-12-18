import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { createApp } from 'vue'
import { A4H, A4W, PAGE_CONTENT_H, PAGE_PAD, computeDocSlices } from './pdf/measure'
import { t } from './i18n'

const PAGE_BREATH = A4H - 2 * PAGE_PAD - PAGE_CONTENT_H

type ExportFormat = 'pdf' | 'png'

type RenderTask =
  | { kind: 'pageCount'; data: unknown }
  | { kind: 'export'; id: string; format?: ExportFormat; data: unknown }

type RenderRequest = { requestId: number; task: RenderTask }

/**
 * 离屏渲染指定简历为与预览一致的 A4 页面容器（794px 宽 + 主题页边距），
 * 分页测量与导出共用；run 返回前容器保持挂载。
 */
async function withOffscreenResume<T>(
  raw: unknown,
  run: (page: HTMLElement, marginPx: number) => Promise<T> | T,
): Promise<T> {
  const [
    { default: ResumeDocument },
    { githubHandleOf, normalizeResume },
    { resolveTheme },
    { fetchContributions },
    { waitForResumeAssets },
    { preloadInfoIcons },
  ] = await Promise.all([
    import('~/components/resume/ResumeDocument.vue'),
    import('./resume-model'),
    import('./resume-theme'),
    import('./contrib'),
    import('./exporters'),
    import('~/components/resume/parts/info-icons'),
  ])

  const data = normalizeResume(raw)
  const marginPx = resolveTheme(data.theme).pageMarginPx
  const handle = githubHandleOf(data)
  const contrib = handle ? await fetchContributions(handle) : null
  await preloadInfoIcons(data.infos)

  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;'
  const page = document.createElement('div')
  page.style.cssText = `width:${A4W}px;padding:${marginPx}px;background:#ffffff;`
  host.appendChild(page)
  document.body.appendChild(host)

  const app = createApp(ResumeDocument, { data, contrib })
  try {
    app.mount(page)
    await waitForResumeAssets(page)
    return await run(page, marginPx)
  } finally {
    app.unmount()
    host.remove()
  }
}

function measurePageCount(raw: unknown): Promise<number> {
  return withOffscreenResume(raw, (page, marginPx) => {
    const doc = page.querySelector('.resume-doc')
    if (!(doc instanceof HTMLElement)) throw new Error(t('分页测量失败：简历未渲染'))
    const contentH = doc.getBoundingClientRect().height
    const pageContentH = Math.max(200, A4H - 2 * marginPx - PAGE_BREATH)
    return Math.max(1, computeDocSlices(doc, 1, contentH, pageContentH, pageContentH + 10).length)
  })
}

function exportResume(
  id: string,
  format: ExportFormat,
  raw: unknown,
): Promise<{ name: string; path: string }> {
  return withOffscreenResume(raw, async (page) => {
    const { exportBaseName, exportResumePdf, exportResumePng } = await import('./exporters')
    const filename = `${exportBaseName(id)}.${format}`
    const result =
      format === 'png'
        ? await exportResumePng(page, filename)
        : await exportResumePdf(page, filename)
    if (!result.path) throw new Error(t('导出失败：未返回文件路径'))
    return { name: result.name, path: result.path }
  })
}

async function runTask(task: RenderTask): Promise<Record<string, unknown>> {
  if (task.kind === 'pageCount') {
    return { pages: await measurePageCount(task.data) }
  }
  const format: ExportFormat = task.format === 'png' ? 'png' : 'pdf'
  return exportResume(task.id, format, task.data)
}

/** 响应 MCP 的渲染任务（分页测量 / 导出）；返回取消订阅函数 */
export async function startRenderTaskListener(): Promise<() => void> {
  return listen<RenderRequest>('mcp-render-task', async ({ payload }) => {
    let result: Record<string, unknown> | null = null
    let error: string | null = null
    try {
      result = await runTask(payload.task)
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause)
    }
    try {
      await invoke('mcp_render_task_reply', { requestId: payload.requestId, result, error })
    } catch {}
  })
}
