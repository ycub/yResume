import { setLocale, t } from './i18n'

export interface StorageConfig {
  schemaVersion: 1
  dataDir: string
  /** 空字符串表示使用系统下载目录 */
  exportDir: string
  /** 包含全部经历的主简历；空字符串表示未设置 */
  masterResumeId: string
  /** 界面语言；未设置时按中文 */
  locale?: 'zh' | 'en'
  dataMigrated?: boolean
}

const CONFIG_KEY = 'yresume:storage-config:v1'
let configPromise: Promise<StorageConfig> | null = null
let configPathPromise: Promise<string> | null = null

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export function isDesktopRuntime(): boolean {
  return isTauriRuntime() && !isMobileRuntime()
}

/** 移动 UA 同时覆盖 Android / iOS WebView 与浏览器。 */
export function isMobileRuntime(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return (
    /android|iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function normalizeConfig(raw: unknown, fallback: StorageConfig): StorageConfig {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const dataDir =
    typeof value.dataDir === 'string' && value.dataDir.trim()
      ? value.dataDir.trim()
      : fallback.dataDir
  return {
    schemaVersion: 1,
    dataDir,
    exportDir: typeof value.exportDir === 'string' ? value.exportDir.trim() : fallback.exportDir,
    masterResumeId:
      typeof value.masterResumeId === 'string'
        ? value.masterResumeId.trim()
        : fallback.masterResumeId,
    locale: value.locale === 'en' ? 'en' : value.locale === 'zh' ? 'zh' : fallback.locale,
    dataMigrated: value.dataMigrated === true || fallback.dataMigrated === true,
  }
}

/** 桌面端应用目录已由 tauri.conf.json 的 appDirectoriesOverride 指到 %APPDATA%\ycub\yResume */
async function defaultConfig(): Promise<StorageConfig> {
  if (isTauriRuntime()) {
    const { appDataDir } = await import('@tauri-apps/api/path')
    return {
      schemaVersion: 1,
      dataDir: await appDataDir(),
      exportDir: '',
      masterResumeId: '',
      locale: 'zh',
      dataMigrated: false,
    }
  }
  return {
    schemaVersion: 1,
    dataDir: 'resumes',
    exportDir: '',
    masterResumeId: '',
    locale: 'zh',
    dataMigrated: true,
  }
}

async function desktopConfigPath(): Promise<string> {
  if (!configPathPromise) {
    configPathPromise = (async () => {
      const { appDataDir, join } = await import('@tauri-apps/api/path')
      const configDir = await appDataDir()
      const { mkdir } = await import('@tauri-apps/plugin-fs')
      await mkdir(configDir, { recursive: true })
      return join(configDir, 'config.json')
    })()
  }
  return configPathPromise
}

async function readConfig(): Promise<StorageConfig> {
  const fallback = await defaultConfig()
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(CONFIG_KEY)
      return normalizeConfig(raw ? JSON.parse(raw) : null, fallback)
    } catch {
      return fallback
    }
  }
  const { readTextFile } = await import('@tauri-apps/plugin-fs')
  let raw: string
  try {
    raw = await readTextFile(await desktopConfigPath())
  } catch {
    return fallback
  }
  let config: StorageConfig
  try {
    config = normalizeConfig(JSON.parse(raw), fallback)
  } catch {
    return fallback
  }
  await allowDataDirectory(config.dataDir)
  if (config.exportDir) {
    // 自定义导出目录可能位于已拔出的移动盘，授权失败不应阻塞启动
    try {
      await allowDataDirectory(config.exportDir)
    } catch {}
  }
  return config
}

async function writeConfig(config: StorageConfig): Promise<void> {
  if (!isTauriRuntime()) {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
    return
  }
  const { writeTextFile } = await import('@tauri-apps/plugin-fs')
  await writeTextFile(await desktopConfigPath(), JSON.stringify(config, null, 2))
}

export function getStorageConfig(): Promise<StorageConfig> {
  if (!configPromise) {
    configPromise = readConfig().catch((error) => {
      configPromise = null
      throw error
    })
  }
  return configPromise
}

/** 丢弃内存缓存并重新读取配置：外部（如 MCP）改动 config.json 后调用 */
export async function reloadStorageConfig(): Promise<StorageConfig> {
  configPromise = null
  return getStorageConfig()
}

export async function updateStorageConfig(patch: Partial<StorageConfig>): Promise<StorageConfig> {
  // 桌面端以磁盘为准再合并，避免外部（如 MCP）刚写入的字段被旧缓存覆盖
  const current = isTauriRuntime() ? await reloadStorageConfig() : await getStorageConfig()
  const next = normalizeConfig({ ...current, ...patch }, current)
  await writeConfig(next)
  configPromise = Promise.resolve(next)
  return next
}

/** 启动时把已保存的界面语言应用上；语言独立于简历数据 */
export async function applyStoredLocale(): Promise<void> {
  try {
    const config = await getStorageConfig()
    if (config.locale) setLocale(config.locale)
  } catch {}
}

export async function allowDataDirectory(directory: string): Promise<string> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<string>('allow_data_directory', { directory })
}

export async function revealDataDirectory(directory: string): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('reveal_data_directory', { directory })
}

export async function pickDirectory(defaultPath?: string): Promise<string | null> {
  if (!isDesktopRuntime()) return null
  const { open } = await import('@tauri-apps/plugin-dialog')
  const selected = await open({ directory: true, multiple: false, recursive: true, defaultPath })
  return typeof selected === 'string' ? selected : null
}

export async function openDirectory(dir: string): Promise<void> {
  const target = dir.trim()
  if (!target) throw new Error(t('目录不能为空'))
  if (!isDesktopRuntime()) return
  await revealDataDirectory(target)
}
