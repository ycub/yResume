import { computed, nextTick, ref, watch, onBeforeUnmount, type Ref } from 'vue'
import { validateResume, type ResumeData } from '../lib/resume-model'
import { putResume } from '../lib/resume-repo'
import { isSaveSuppressed } from '../lib/save-suppression'
import { currentLocale, t } from '../lib/i18n'

type Status = 'idle' | 'saving' | 'dirty' | 'saved' | 'error'

let activeFlush: (() => Promise<void>) | null = null

/** 离开当前编辑器前调用，确保防抖期间的修改已经落盘。 */
export async function flushActiveAutosave(): Promise<void> {
  await activeFlush?.()
}

export function useAutosave(opts: { id: string | (() => string); data: Ref<ResumeData> }) {
  const status = ref<Status>('idle')
  const errorDetail = ref<string | null>(null)
  const savedTime = ref('')
  const savedHint = ref('')
  let timer: ReturnType<typeof setTimeout> | null = null
  let inflight: Promise<void> | null = null
  let composing = false
  let revision = 0
  let adopting = false

  const currentId = () => (typeof opts.id === 'function' ? opts.id() : opts.id)

  const error = computed<string | null>(() =>
    errorDetail.value === null
      ? null
      : t('保存失败：{msg}（Ctrl+S 重试）', { msg: errorDetail.value || t('存储错误') }),
  )

  const statusText = computed(() => {
    if (status.value === 'saving') return t('保存中…')
    if (status.value === 'error') return error.value || t('保存失败')
    if (status.value === 'dirty') return t('待自动保存…')
    if (status.value === 'saved') {
      const hint = savedHint.value ? t('（{msg}）', { msg: savedHint.value }) : ''
      return t('已自动保存 {time}', { time: savedTime.value }) + hint
    }
    return t('就绪')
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
      errorDetail.value = null
      if (revision !== savedRevision) {
        status.value = 'dirty'
        scheduleSave()
        return
      }
      savedHint.value = errs.length ? errs[0] : ''
      savedTime.value = new Date().toLocaleTimeString(
        currentLocale.value === 'en' ? 'en-US' : 'zh-CN',
        { hour12: false },
      )
      status.value = 'saved'
    } catch (cause) {
      status.value = 'error'
      errorDetail.value = (cause as Error)?.message || ''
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
    errorDetail.value = null
    scheduleSave()
  }

  watch(
    () => opts.data.value,
    () => {
      if (adopting) return
      touch()
    },
    { deep: true },
  )

  /** 外部（如 MCP）改动后采用磁盘数据：不触发自动保存，状态回到干净 */
  async function adoptExternal(next: ResumeData): Promise<void> {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    errorDetail.value = null
    adopting = true
    opts.data.value = next
    await nextTick()
    adopting = false
    status.value = 'idle'
  }

  /** 放弃尚未落盘的修改（简历已被外部删除），避免卸载时把旧数据写回 */
  function discardPending(): void {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    errorDetail.value = null
    status.value = 'idle'
  }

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
    adoptExternal,
    discardPending,
    setComposing: (value: boolean) => {
      composing = value
    },
  }
}
