import { ref } from 'vue'

// 单窗口：已打开的简历标签存在一个键里，不再区分窗口
const TABS_KEY = 'yresume:tabs:v1'

function readTabs(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(TABS_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

const tabs = ref<string[]>(readTabs())

function persist() {
  try {
    localStorage.setItem(TABS_KEY, JSON.stringify(tabs.value))
  } catch {
    // localStorage 不可用时忽略，标签仅在内存里
  }
}

/** 启动时清空上次残留的标签（与单窗口的“每次启动干净开始”一致） */
export function clearAllTabs(): void {
  tabs.value = []
  try {
    localStorage.removeItem(TABS_KEY)
  } catch {
    // ignore
  }
}

export function useResumeTabs() {
  function refreshTabs() {
    tabs.value = readTabs()
  }

  function openTab(id: string) {
    if (tabs.value.includes(id)) return
    tabs.value.push(id)
    persist()
  }

  function removeTab(id: string) {
    if (!tabs.value.includes(id)) return
    tabs.value = tabs.value.filter((item) => item !== id)
    persist()
  }

  function renameTab(oldId: string, newId: string) {
    const index = tabs.value.indexOf(oldId)
    if (index < 0) return
    tabs.value.splice(index, 1, newId)
    persist()
  }

  return { tabs, refreshTabs, openTab, removeTab, renameTab }
}
