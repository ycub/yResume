export interface StorageConfig {
  schemaVersion: 1
  dataDir: string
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
    dataMigrated: value.dataMigrated === true || fallback.dataMigrated === true,
  }
}

async function defaultConfig(): Promise<StorageConfig> {
  if (isTauriRuntime()) {
    const { appDataDir, join } = await import('@tauri-apps/api/path')
    return {
      schemaVersion: 1,
      dataDir: await join(await appDataDir(), 'yResume'),
      dataMigrated: false,
    }
  }
  return {
    schemaVersion: 1,
    dataDir: 'resumes',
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

export async function updateStorageConfig(patch: Partial<StorageConfig>): Promise<StorageConfig> {
  const current = await getStorageConfig()
  const next = normalizeConfig({ ...current, ...patch }, current)
  await writeConfig(next)
  configPromise = Promise.resolve(next)
  return next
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
  if (!target) throw new Error('目录不能为空')
  if (!isDesktopRuntime()) return
  await revealDataDirectory(target)
}
