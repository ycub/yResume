import { computed, ref, watch, onBeforeUnmount, type Ref } from 'vue'
import { validateResume, type ResumeData } from '../lib/resume-model'
import { putResume } from '../lib/resume-repo'
import { isSaveSuppressed } from '../lib/save-suppression'

type Status = 'idle' | 'saving' | 'dirty' | 'saved' | 'error'

let activeFlush: (() => Promise<void>) | null = null

/** 离开当前编辑器前调用，确保防抖期间的修改已经落盘。 */
export async function flushActiveAutosave(): Promise<void> {
  await activeFlush?.()
}

export function useAutosave(opts: { id: string | (() => string); data: Ref<ResumeData> }) {
  const status = ref<Status>('idle')
  const error = ref<string | null>(null)
  const savedText = ref('')
  let timer: ReturnType<typeof setTimeout> | null = null
  let inflight: Promise<void> | null = null
  let composing = false
  let revision = 0

  const currentId = () => (typeof opts.id === 'function' ? opts.id() : opts.id)

  const statusText = computed(() => {
    if (status.value === 'saving') return '保存中…'
    if (status.value === 'error') return error.value || '保存失败'
    if (status.value === 'dirty') return '待自动保存…'
    if (status.value === 'saved') return savedText.value
    return '就绪'
  })

  function scheduleSave() {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void saveNow().catch(() => {}), 1000)
  }

  async function performSave(): Promise<void> {
    const id = currentId()
    if (isSaveSuppressed(id)) return
    if (status.value !== 'dirty' && status.value !== 'saving' && status.value !== 'error') return

    const savedRevision = revision
    const snapshot = JSON.parse(JSON.stringify(opts.data.value)) as ResumeData
    const errs = validateResume(snapshot)
    status.value = 'saving'
    try {
      await putResume(id, snapshot)
      error.value = null
      if (revision !== savedRevision) {
        status.value = 'dirty'
        scheduleSave()
        return
      }
      const hint = errs.length ? `（${errs[0]}）` : ''
      savedText.value =
        '已自动保存 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }) + hint
      status.value = 'saved'
    } catch (cause) {
      status.value = 'error'
      error.value = '保存失败：' + ((cause as Error)?.message || '存储错误') + '（Ctrl+S 重试）'
      throw cause
    }
  }

  function saveNow(): Promise<void> {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    const run = (inflight ?? Promise.resolve()).catch(() => {}).then(performSave)
    inflight = run
    const clear = () => {
      if (inflight === run) inflight = null
    }
    void run.then(clear, clear)
    return run
  }

  const flush = async () => {
    if (isSaveSuppressed(currentId())) return
    while (status.value === 'dirty' || status.value === 'saving' || status.value === 'error') {
      await saveNow()
    }
  }
  activeFlush = flush

  function touch() {
    if (composing) return
    revision++
    status.value = 'dirty'
    error.value = null
    scheduleSave()
  }

  watch(
    () => opts.data.value,
    () => touch(),
    { deep: true },
  )

  function onHide() {
    if (status.value !== 'dirty' && status.value !== 'saving' && status.value !== 'error') return
    void saveNow().catch(() => {})
  }
  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') onHide()
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVisibilityChange)
  }
  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', onHide)
    if (typeof document !== 'undefined')
      document.removeEventListener('visibilitychange', onVisibilityChange)
    if (activeFlush === flush) activeFlush = null
    if (
      timer ||
      status.value === 'dirty' ||
      status.value === 'saving' ||
      status.value === 'error'
    ) {
      void saveNow().catch(() => {})
    }
  })

  return {
    status,
    statusText,
    error,
    saveNow,
    touch,
    setComposing: (value: boolean) => {
      composing = value
    },
  }
}
