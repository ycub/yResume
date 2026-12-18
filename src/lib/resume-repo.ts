import { createStore, get, set, del, entries } from 'idb-keyval'
import { normalizeResume, type ResumeData } from './resume-model'
import { presetResume } from './resume-presets'
import { t } from './i18n'
import {
  allowDataDirectory,
  getStorageConfig,
  isTauriRuntime,
  updateStorageConfig,
} from './storage'

const store = createStore('resume-local', 'resumes')
const FILES = '/__resume-files'
const INIT_FLAG = 'yresume:initialized'
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i

function markInitialized(): void {
  try {
    localStorage.setItem(INIT_FLAG, '1')
  } catch {}
}

function initialized(): boolean {
  try {
    return localStorage.getItem(INIT_FLAG) === '1'
  } catch {
    return false
  }
}

const desktopMode = isTauriRuntime()
const fileMode = !desktopMode && import.meta.env.DEV

export interface ResumeMeta {
  id: string
  role: string
  mtime: number
}
interface StoredResume {
  id: string
  data: ResumeData
  mtime: number
}
interface FileRecord {
  id: string
  mtime: number
  data: unknown
}

interface ResumeBackend {
  list(): Promise<ResumeMeta[]>
  get(id: string): Promise<ResumeData | null>
  put(id: string, data: ResumeData): Promise<void>
  remove(id: string): Promise<void>
  exists(id: string): Promise<boolean>
}

function metaOf(id: string, data: ResumeData, mtime: number): ResumeMeta {
  return { id, role: data.role, mtime }
}

async function idbRecords(): Promise<[string, StoredResume][]> {
  const all = (await entries(store)) as unknown as [string, StoredResume][]
  return all.map(([id, rec]) => [String(id), rec])
}

async function idbPut(id: string, data: ResumeData): Promise<void> {
  const rec: StoredResume = { id, data: JSON.parse(JSON.stringify(data)), mtime: Date.now() }
  await set(id, rec, store)
}

async function joinPath(...parts: string[]): Promise<string> {
  const { join } = await import('@tauri-apps/api/path')
  return join(...parts)
}

async function desktopFs() {
  return import('@tauri-apps/plugin-fs')
}

async function resumesDir(dataDir: string): Promise<string> {
  return joinPath(dataDir, 'resumes')
}

async function resumeFile(id: string, dataDir: string): Promise<string> {
  return joinPath(await resumesDir(dataDir), `${id}.json`)
}

async function ensureDesktopDirs(dataDir: string): Promise<string> {
  const fs = await desktopFs()
  await fs.mkdir(dataDir, { recursive: true })
  const dir = await resumesDir(dataDir)
  await fs.mkdir(dir, { recursive: true })
  return dir
}

async function desktopExists(id: string): Promise<boolean> {
  if (resumeFileNameError(id)) return false
  const config = await getStorageConfig()
  const fs = await desktopFs()
  return fs.exists(await resumeFile(id, config.dataDir))
}

async function desktopPutRaw(id: string, data: ResumeData): Promise<void> {
  const config = await getStorageConfig()
  await ensureDesktopDirs(config.dataDir)
  const fs = await desktopFs()
  const path = await resumeFile(id, config.dataDir)
  const temp = `${path}.${crypto.randomUUID()}.tmp`
  try {
    await fs.writeTextFile(temp, JSON.stringify(data, null, 2))
    await fs.rename(temp, path)
  } finally {
    await fs.remove(temp).catch(() => {})
  }
}

async function desktopGetRaw(id: string): Promise<ResumeData | null> {
  if (resumeFileNameError(id)) return null
  const config = await getStorageConfig()
  const fs = await desktopFs()
  const path = await resumeFile(id, config.dataDir)
  if (!(await fs.exists(path))) return null
  return normalizeResume(JSON.parse(await fs.readTextFile(path)))
}

async function desktopListRaw(): Promise<ResumeMeta[]> {
  const config = await getStorageConfig()
  const fs = await desktopFs()
  const dir = await ensureDesktopDirs(config.dataDir)
  const records: ResumeMeta[] = []
  for (const entry of await fs.readDir(dir)) {
    if (!/\.json$/i.test(entry.name)) continue
    const path = await joinPath(dir, entry.name)
    try {
      const [text, info] = await Promise.all([fs.readTextFile(path), fs.stat(path)])
      const data = normalizeResume(JSON.parse(text))
      const mtime = typeof info.mtime === 'number' ? info.mtime : Date.now()
      records.push(metaOf(entry.name.replace(/\.json$/i, ''), data, mtime))
    } catch {
      console.warn(`跳过损坏的简历文件：${entry.name}`)
    }
  }
  return records.sort((a, b) => b.mtime - a.mtime)
}

async function desktopRemoveRaw(id: string): Promise<void> {
  if (resumeFileNameError(id)) return
  const config = await getStorageConfig()
  const fs = await desktopFs()
  const path = await resumeFile(id, config.dataDir)
  if (await fs.exists(path)) await fs.remove(path)
}

async function migrateIdbToDesktop(): Promise<void> {
  const config = await getStorageConfig()
  if (config.dataMigrated) return
  for (const [key, rec] of await idbRecords()) {
    const id = String(rec?.id ?? key)
    if (resumeFileNameError(id)) continue
    if (await desktopExists(id)) continue
    await desktopPutRaw(id, normalizeResume(rec?.data))
  }
  await updateStorageConfig({ dataMigrated: true })
}

let desktopBackendPromise: Promise<ResumeBackend> | null = null

function desktopBackend(): Promise<ResumeBackend> {
  if (!desktopBackendPromise) {
    desktopBackendPromise = (async () => {
      await migrateIdbToDesktop()
      return {
        list: desktopListRaw,
        get: desktopGetRaw,
        put: desktopPutRaw,
        remove: desktopRemoveRaw,
        exists: desktopExists,
      }
    })().catch((error) => {
      desktopBackendPromise = null
      throw error
    })
  }
  return desktopBackendPromise
}

async function fileList(): Promise<FileRecord[]> {
  const res = await fetch(FILES)
  if (!res.ok) throw new Error(t('读取简历文件失败（HTTP {status}）', { status: res.status }))
  const body = (await res.json()) as { files?: FileRecord[] }
  return body.files ?? []
}

async function fileGet(id: string): Promise<ResumeData | null> {
  const res = await fetch(`${FILES}/${encodeURIComponent(id)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(t('读取简历失败（HTTP {status}）', { status: res.status }))
  return normalizeResume(await res.json())
}

async function filePut(id: string, data: ResumeData): Promise<void> {
  const res = await fetch(`${FILES}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error(t('保存简历失败（HTTP {status}）', { status: res.status }))
}

async function fileDelete(id: string): Promise<void> {
  const res = await fetch(`${FILES}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404)
    throw new Error(t('删除简历失败（HTTP {status}）', { status: res.status }))
}

async function fileExists(id: string): Promise<boolean> {
  const res = await fetch(`${FILES}/${encodeURIComponent(id)}`)
  if (res.status === 404) return false
  if (!res.ok) throw new Error(t('读取简历失败（HTTP {status}）', { status: res.status }))
  return true
}

let migrated = false

async function migrateIdbToFiles(): Promise<void> {
  if (migrated) return
  if ((await fileList()).length) {
    migrated = true
    return
  }
  for (const [id, rec] of await idbRecords()) {
    await filePut(id, normalizeResume(rec?.data))
  }
  migrated = true
}

const fileBackend: ResumeBackend = {
  async list() {
    await migrateIdbToFiles()
    const files = await fileList()
    return files
      .map((r) => metaOf(r.id, normalizeResume(r.data), r.mtime))
      .sort((a, b) => b.mtime - a.mtime)
  },
  get: fileGet,
  put: filePut,
  remove: fileDelete,
  exists: fileExists,
}

const idbBackend: ResumeBackend = {
  async list() {
    const all = await idbRecords()
    return all
      .map(([id, rec]) => metaOf(id, normalizeResume(rec?.data), rec?.mtime ?? 0))
      .sort((a, b) => b.mtime - a.mtime)
  },
  async get(id) {
    const rec = (await get(id, store)) as StoredResume | undefined
    return rec ? normalizeResume(rec.data) : null
  },
  put: idbPut,
  async remove(id) {
    await del(id, store)
  },
  async exists(id) {
    return Boolean(await get(id, store))
  },
}

function backend(): Promise<ResumeBackend> {
  if (desktopMode) return desktopBackend()
  return Promise.resolve(fileMode ? fileBackend : idbBackend)
}

export async function listResumes(): Promise<ResumeMeta[]> {
  return (await backend()).list()
}

export async function getResume(id: string): Promise<ResumeData | null> {
  return (await backend()).get(id)
}

export async function putResume(id: string, data: ResumeData): Promise<void> {
  const invalid = resumeFileNameError(id)
  if (invalid) throw new Error(invalid)
  await (await backend()).put(id, data)
  markInitialized()
}

export async function deleteResume(id: string): Promise<void> {
  await (await backend()).remove(id)
  markInitialized()
}

export async function setDataDirectory(nextDir: string): Promise<void> {
  if (!isTauriRuntime()) throw new Error(t('浏览器版本使用浏览器内部存储，无需设置数据目录'))
  const target = nextDir.trim()
  if (!target) throw new Error(t('数据目录不能为空'))
  const current = await getStorageConfig()
  if (current.dataDir === target) return

  if (desktopMode) {
    const allowedPath = await allowDataDirectory(target)
    const fs = await desktopFs()
    await fs.mkdir(await resumesDir(allowedPath), { recursive: true })
    const source = await resumesDir(current.dataDir)
    if (await fs.exists(source)) {
      for (const entry of await fs.readDir(source)) {
        if (!/\.json$/i.test(entry.name)) continue
        const text = await fs.readTextFile(await joinPath(source, entry.name))
        const targetPath = await joinPath(await resumesDir(allowedPath), entry.name)
        const tempPath = `${targetPath}.${crypto.randomUUID()}.tmp`
        await fs.writeTextFile(tempPath, text)
        await fs.rename(tempPath, targetPath)
      }
    }
    await updateStorageConfig({ dataDir: allowedPath })
    return
  }
  await updateStorageConfig({ dataDir: target })
}

/** 简历文件名即简历 id；返回错误提示，合法时返回 null */
export function resumeFileNameError(fileName: string): string | null {
  const name = fileName.trim()
  if (!name) return t('请填写文件名')
  if (name.length > 80) return t('文件名不能超过 80 个字符')
  if (name.startsWith('.')) return t('文件名不能以 . 开头')
  if (/[\\/:*?"<>|]/.test(name)) return t('文件名不能包含 \\ / : * ? " < > |')
  if (Array.from(name).some((char) => char.charCodeAt(0) < 32)) {
    return t('文件名不能包含控制字符')
  }
  if (/[. ]$/.test(name)) return t('文件名不能以空格或 . 结尾')
  if (WINDOWS_RESERVED.test(name)) return t('文件名不能使用 Windows 保留名称')
  return null
}

async function uniqueId(base: string): Promise<string> {
  let id = base
  let n = 2
  while (await (await backend()).exists(id)) id = `${base}-${n++}`
  return id
}

export interface CreateResumeOptions {
  preset?: string
  from?: string
}

export async function createResume(
  fileName: string,
  options: CreateResumeOptions = {},
): Promise<string> {
  const base = fileName.trim()
  const invalid = resumeFileNameError(base)
  if (invalid) throw new Error(invalid)
  const id = await uniqueId(base)
  const source = options.from ? await getResume(options.from) : null
  const data = source ? normalizeResume(source) : presetResume(options.preset)
  await putResume(id, data)
  return id
}

export async function renameResume(oldId: string, newId: string): Promise<string> {
  const base = newId.trim()
  if (base === oldId) return oldId
  const invalid = resumeFileNameError(base)
  if (invalid) throw new Error(invalid)
  if (await (await backend()).exists(base)) throw new Error(t('同名简历已存在'))
  const data = await getResume(oldId)
  if (!data) throw new Error(t('简历不存在'))
  await putResume(base, data)
  await deleteResume(oldId)
  return base
}

export async function importResume(id: string, raw: unknown): Promise<string> {
  const base = String(id || '').trim() || 'imported'
  const invalid = resumeFileNameError(base)
  if (invalid) throw new Error(invalid)
  const finalId = await uniqueId(base)
  await putResume(finalId, normalizeResume(raw))
  return finalId
}

export async function seedIfEmpty(): Promise<void> {
  if (initialized()) return
  if ((await listResumes()).length) return
  try {
    const res = await fetch('/seed/default.json')
    if (res.ok) await putResume('default', normalizeResume(await res.json()))
  } catch {}
}
