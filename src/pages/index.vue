<script setup lang="ts">
import { FilePlus2, PlugZap, RefreshCw, Search, Settings, Trash2, Upload, X } from '@lucide/vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from '@ui-sdk/vue/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import ResumeCard from '@/components/home/ResumeCard.vue'
import EmptyState from '@/components/home/EmptyState.vue'
import CreateResumeDialog from '@/components/home/CreateResumeDialog.vue'
import RenameResumeDialog from '@/components/home/RenameResumeDialog.vue'
import DeleteResumeDialog from '@/components/home/DeleteResumeDialog.vue'
import StorageSettingsDialog from '@/components/settings/StorageSettingsDialog.vue'
import McpSettingsDialog from '@/components/settings/McpSettingsDialog.vue'
import { listResumes, importResume, seedIfEmpty, type ResumeMeta } from '~/lib/resume-repo'
import { normalizeResume } from '~/lib/resume-model'
import { exportBaseName } from '~/lib/exporters'
import { useResumeTabs } from '~/composables/useResumeTabs'
import { isTauriRuntime } from '~/lib/storage'

const router = useRouter()
const resumes = ref<ResumeMeta[]>([])
const createOpen = ref(false)
const createFrom = ref<ResumeMeta | null>(null)
const deleteTarget = ref<ResumeMeta | null>(null)
const renameTarget = ref<ResumeMeta | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const settingsOpen = ref(false)
const mcpOpen = ref(false)
const selectMode = ref(false)
const selectedIds = ref(new Set<string>())
const batchDeleteOpen = ref(false)
const query = ref('')
const sort = ref<'recent' | 'name' | 'oldest'>('recent')
const { openTab, removeTab, renameTab } = useResumeTabs()

const sortOptions = [
  { value: 'recent', label: '最近更新' },
  { value: 'name', label: '名称排序' },
  { value: 'oldest', label: '最早更新' },
]

const selectedCount = computed(() => selectedIds.value.size)
const batchTargets = computed(() => resumes.value.filter((r) => selectedIds.value.has(r.id)))
const allSelected = computed(
  () => resumes.value.length > 0 && selectedCount.value === resumes.value.length,
)

const visibleResumes = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = resumes.value.filter(
    (r) => !q || r.id.toLowerCase().includes(q) || (r.role || '').toLowerCase().includes(q),
  )
  return [...list].sort((a, b) => {
    if (sort.value === 'name') return a.id.localeCompare(b.id, 'zh-CN')
    if (sort.value === 'oldest') return a.mtime - b.mtime
    return b.mtime - a.mtime
  })
})

async function load() {
  resumes.value = await listResumes()
}

const refreshing = ref(false)

function listSignature(list: ResumeMeta[]) {
  return list.map((r) => `${r.id}\u0000${r.role}\u0000${r.mtime}`).join('\u0001')
}

async function refreshFromDisk() {
  if (document.visibilityState !== 'visible' || refreshing.value) return
  refreshing.value = true
  try {
    const next = await listResumes()
    if (listSignature(next) === listSignature(resumes.value)) return
    resumes.value = next
    if (selectMode.value) {
      const valid = new Set(next.map((r) => r.id))
      selectedIds.value = new Set([...selectedIds.value].filter((id) => valid.has(id)))
    }
  } catch {
  } finally {
    refreshing.value = false
  }
}

function onWindowFocus() {
  void refreshFromDisk()
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') void refreshFromDisk()
}

onMounted(() => {
  void (async () => {
    await seedIfEmpty()
    await load()
  })()
  if (!isTauriRuntime()) return
  window.addEventListener('focus', onWindowFocus)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  window.removeEventListener('focus', onWindowFocus)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

function enterSelectMode() {
  selectMode.value = true
  selectedIds.value = new Set()
}

function exitSelectMode() {
  selectMode.value = false
  selectedIds.value = new Set()
  batchDeleteOpen.value = false
}

function toggleSelect(id: string) {
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIds.value = next
}

function toggleSelectAll() {
  selectedIds.value = allSelected.value ? new Set() : new Set(resumes.value.map((r) => r.id))
}

async function onDeleted() {
  if (selectMode.value) exitSelectMode()
  await load()
}

function formatRelative(ms: number) {
  const diff = Math.max(0, Date.now() - ms)
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 2 * day) return '昨天'
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms))
}

function openCreate(from: ResumeMeta | null) {
  createFrom.value = from
  createOpen.value = true
}

function goEdit(id: string) {
  openTab(id)
  router.push(`/edit/${encodeURIComponent(id)}`)
}

function importEntries(parsed: unknown, fileName: string): [string, unknown][] {
  const base = exportBaseName(fileName)
  if (Array.isArray(parsed)) {
    return parsed.map((item: any, index: number) => [
      String(item?.name || `${base}-${index + 1}`),
      item,
    ])
  }
  if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>
    return 'name' in record ? [[base, record]] : Object.entries(record)
  }
  return []
}

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return

  let imported = 0
  const failed: string[] = []
  for (const file of files) {
    try {
      const entries = importEntries(JSON.parse(await file.text()), file.name)
      if (!entries.length) {
        failed.push(file.name)
        continue
      }
      let fileHadFailure = false
      for (const [id, raw] of entries) {
        try {
          await importResume(id, normalizeResume(raw))
          imported++
        } catch {
          fileHadFailure = true
        }
      }
      if (fileHadFailure) failed.push(file.name)
    } catch {
      failed.push(file.name)
    }
  }

  await load()
  if (imported) toast.success(`已导入 ${imported} 份简历`)
  if (failed.length) {
    const names = [...new Set(failed)].slice(0, 3).join('、')
    toast.error(`${failed.length} 个文件导入失败：${names}${failed.length > 3 ? ' 等' : ''}`)
  }
}
</script>

<template>
  <div
    class="home-scroll h-full min-w-0 flex-1 overflow-y-auto bg-[#f2f4f8] px-4 py-6 [--primary:#2457d6] [--ring:#7aa2f7] sm:px-6 sm:py-8"
  >
    <div class="mx-auto max-w-5xl">
      <header
        class="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#d8dee8] pb-5"
      >
        <div>
          <h1 class="font-serif text-2xl font-semibold tracking-tight text-[#172033]">yResume</h1>
          <p class="mt-0.5 text-sm text-[#5b6472]">{{ resumes.length }} 份简历</p>
        </div>
        <div v-if="!selectMode" class="flex flex-wrap gap-2">
          <Button variant="outline" class="flex-1 sm:flex-none" @click="fileInput?.click()"
            ><Upload />导入 JSON</Button
          >
          <Button
            v-if="isTauriRuntime()"
            variant="outline"
            class="flex-1 sm:flex-none"
            @click="settingsOpen = true"
            ><Settings />存储设置</Button
          >
          <Button
            v-if="isTauriRuntime()"
            variant="outline"
            class="flex-1 sm:flex-none"
            @click="mcpOpen = true"
            ><PlugZap />MCP 设置</Button
          >
          <Button
            variant="outline"
            class="flex-1 sm:flex-none"
            :disabled="!resumes.length"
            @click="enterSelectMode"
            >批量管理</Button
          >
          <Button class="flex-1 sm:flex-none" @click="openCreate(null)"
            ><FilePlus2 />新建简历</Button
          >
        </div>
        <input
          ref="fileInput"
          type="file"
          multiple
          accept=".json,application/json"
          class="hidden"
          @change="onImportFile"
        />
      </header>

      <div
        v-if="selectMode"
        class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d8dee8] bg-white px-4 py-3"
      >
        <div class="flex items-center gap-3">
          <Button variant="outline" size="sm" @click="toggleSelectAll">{{
            allSelected ? '取消全选' : '全选'
          }}</Button>
          <span class="text-sm text-[#5b6472]">已选 {{ selectedCount }} 份</span>
        </div>
        <div class="flex gap-2">
          <Button variant="outline" size="sm" @click="exitSelectMode">退出</Button>
          <Button
            variant="destructive"
            size="sm"
            :disabled="!selectedCount"
            @click="batchDeleteOpen = true"
            ><Trash2 />批量删除</Button
          >
        </div>
      </div>

      <div v-else class="mb-4 flex flex-wrap items-center gap-3">
        <div class="relative min-w-56 flex-1">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8f9aab]"
            aria-hidden="true"
          />
          <Input
            v-model="query"
            aria-label="搜索简历"
            placeholder="搜索名称或岗位"
            class="bg-white pl-9 pr-9"
          />
          <Button
            v-if="query"
            variant="ghost"
            size="icon-xs"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-[#475569] hover:bg-[#eef1f6] hover:text-[#172033]"
            aria-label="清空关键词"
            title="清空关键词"
            @click="query = ''"
          >
            <X />
          </Button>
        </div>
        <NativeSelect
          v-model="sort"
          :options="sortOptions"
          aria-label="排序方式"
          class="w-36 bg-white"
        />
        <Button
          variant="outline"
          size="icon-sm"
          :disabled="refreshing"
          aria-label="刷新列表"
          title="刷新列表"
          @click="refreshFromDisk()"
        >
          <RefreshCw :class="refreshing ? 'animate-spin' : ''" />
        </Button>
        <span class="ml-auto text-sm text-[#475569]">
          显示 {{ visibleResumes.length }} / {{ resumes.length }}
        </span>
      </div>

      <div
        v-if="visibleResumes.length"
        role="list"
        aria-label="简历列表"
        class="flex flex-col gap-2"
      >
        <ResumeCard
          v-for="r in visibleResumes"
          :key="r.id"
          :memo="r"
          :format-relative="formatRelative"
          :selectable="selectMode"
          :selected="selectedIds.has(r.id)"
          @toggle="toggleSelect(r.id)"
          @open="goEdit(r.id)"
          @rename="renameTarget = r"
          @copy="openCreate(r)"
          @delete="deleteTarget = r"
        />
      </div>
      <EmptyState v-else-if="!resumes.length">
        <span>点右上角“新建简历”开始，或导入已有 JSON。</span>
      </EmptyState>
      <div
        v-else
        class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-[#c7cdd6] bg-white px-6 py-16 text-center"
      >
        <p class="text-sm font-medium text-[#172033]">没有匹配的简历</p>
        <p class="text-sm text-[#5b6472]">换个关键词，或清空搜索后查看全部。</p>
        <Button variant="outline" size="sm" @click="query = ''">清空搜索</Button>
      </div>
    </div>

    <CreateResumeDialog v-model:open="createOpen" :from="createFrom" @created="goEdit" />

    <RenameResumeDialog
      :open="Boolean(renameTarget)"
      :target="renameTarget"
      @update:open="
        (o: boolean) => {
          if (!o) renameTarget = null
        }
      "
      @renamed="
        (oldId, newId) => {
          renameTab(oldId, newId)
          load()
        }
      "
    />

    <DeleteResumeDialog
      :open="Boolean(deleteTarget) || batchDeleteOpen"
      :target="deleteTarget"
      :targets="batchDeleteOpen ? batchTargets : []"
      @update:open="
        (o: boolean) => {
          if (!o) {
            deleteTarget = null
            batchDeleteOpen = false
          }
        }
      "
      @deleted="onDeleted"
    />

    <StorageSettingsDialog v-model:open="settingsOpen" @saved="load()" />
    <McpSettingsDialog v-model:open="mcpOpen" />
  </div>
</template>

<style scoped>
.home-scroll {
  scrollbar-color: #b9c2cf transparent;
}
.home-scroll::-webkit-scrollbar {
  width: 10px;
}
.home-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.home-scroll::-webkit-scrollbar-thumb {
  background: #b9c2cf;
  border: 2px solid #f2f4f8;
  border-radius: 999px;
}
.home-scroll::-webkit-scrollbar-thumb:hover {
  background: #8f9aab;
}
</style>
