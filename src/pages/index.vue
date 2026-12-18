<script setup lang="ts">
import {
  FilePlus2,
  ListChecks,
  RefreshCw,
  Search,
  SquareCheck,
  SquareDashed,
  Trash2,
  Upload,
  X,
} from '@lucide/vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from '~/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { TooltipButton } from '@/components/ui/tooltip'
import ResumeCard from '@/components/home/ResumeCard.vue'
import EmptyState from '@/components/home/EmptyState.vue'
import CreateResumeDialog from '@/components/home/CreateResumeDialog.vue'
import RenameResumeDialog from '@/components/home/RenameResumeDialog.vue'
import DeleteResumeDialog from '@/components/home/DeleteResumeDialog.vue'
import { listResumes, importResume, seedIfEmpty, type ResumeMeta } from '~/lib/resume-repo'
import { normalizeResume } from '~/lib/resume-model'
import { exportBaseName } from '~/lib/exporters'
import { onMcpDataChange } from '~/lib/mcp-data-sync'
import { useResumeTabs } from '~/composables/useResumeTabs'
import { useCreateResumeRequest } from '~/composables/useCreateResume'
import { useImportResumeRequest } from '~/composables/useFileActions'
import { currentLocale, t, tn } from '~/lib/i18n'
import {
  getStorageConfig,
  isDesktopRuntime,
  isTauriRuntime,
  reloadStorageConfig,
  updateStorageConfig,
} from '~/lib/storage'

const router = useRouter()
const resumes = ref<ResumeMeta[]>([])
const createOpen = ref(false)
const createFrom = ref<ResumeMeta | null>(null)
const deleteTarget = ref<ResumeMeta | null>(null)
const renameTarget = ref<ResumeMeta | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const selectMode = ref(false)
const masterId = ref('')
const selectedIds = ref(new Set<string>())
const batchDeleteOpen = ref(false)
const query = ref('')
const sort = ref<'recent' | 'name' | 'oldest'>('recent')
const { openTab, removeTab, renameTab } = useResumeTabs()

const createRequest = useCreateResumeRequest()
watch(createRequest, (pending) => {
  if (!pending) return
  createRequest.value = false
  createOpen.value = true
})

const importRequest = useImportResumeRequest()
watch(importRequest, (pending) => {
  if (!pending) return
  importRequest.value = false
  fileInput.value?.click()
})

const sortOptions = computed(() => [
  { value: 'recent', label: t('最近更新') },
  { value: 'name', label: t('名称排序') },
  { value: 'oldest', label: t('最早更新') },
])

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
  const config = await getStorageConfig()
  masterId.value = config.masterResumeId
  if (masterId.value && !resumes.value.some((resume) => resume.id === masterId.value)) {
    masterId.value = ''
    await updateStorageConfig({ masterResumeId: '' })
  }
}

async function toggleMaster(id: string) {
  const next = masterId.value === id ? '' : id
  try {
    await updateStorageConfig({ masterResumeId: next })
    masterId.value = next
    toast.success(next ? t('已设为主简历') : t('已取消主简历'))
  } catch {
    toast.error(t('保存主简历设置失败'))
  }
}

async function onRenamed(oldId: string, newId: string) {
  if (masterId.value === oldId) {
    try {
      await updateStorageConfig({ masterResumeId: newId })
      masterId.value = newId
    } catch {}
  }
  renameTab(oldId, newId)
  await load()
}

const refreshing = ref(false)
let refreshQueued = false

function listSignature(list: ResumeMeta[]) {
  return list.map((r) => `${r.id}\u0000${r.role}\u0000${r.mtime}`).join('\u0001')
}

async function refreshFromDisk() {
  if (document.visibilityState !== 'visible') return
  if (refreshing.value) {
    refreshQueued = true
    return
  }
  refreshing.value = true
  try {
    // 配置可能被外部（如 MCP 设置主简历）改动，重新读取以同步主简历标记
    const config = await reloadStorageConfig()
    const next = await listResumes()
    const master = config.masterResumeId
    masterId.value = master && next.some((resume) => resume.id === master) ? master : ''
    if (listSignature(next) === listSignature(resumes.value)) return
    resumes.value = next
    if (selectMode.value) {
      const valid = new Set(next.map((r) => r.id))
      selectedIds.value = new Set([...selectedIds.value].filter((id) => valid.has(id)))
    }
  } catch {
  } finally {
    refreshing.value = false
    if (refreshQueued) {
      refreshQueued = false
      void refreshFromDisk()
    }
  }
}

function onWindowFocus() {
  void refreshFromDisk()
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') void refreshFromDisk()
}

let unlistenMcp: (() => void) | null = null
let disposed = false

onMounted(() => {
  void (async () => {
    await seedIfEmpty()
    await load()
    if (!isTauriRuntime() || disposed) return
    const off = await onMcpDataChange(() => {
      void refreshFromDisk()
    })
    if (disposed) off()
    else unlistenMcp = off
  })()
  window.addEventListener('keydown', onSelectModeKeydown)
  if (!isTauriRuntime()) return
  window.addEventListener('focus', onWindowFocus)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  disposed = true
  unlistenMcp?.()
  unlistenMcp = null
  window.removeEventListener('keydown', onSelectModeKeydown)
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

function onSelectModeKeydown(event: KeyboardEvent) {
  if (!selectMode.value || event.key !== 'Escape' || event.defaultPrevented) return
  if (batchDeleteOpen.value || createOpen.value || deleteTarget.value || renameTarget.value) return
  event.preventDefault()
  exitSelectMode()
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
  if (diff < minute) return t('刚刚')
  if (diff < hour) return t('{n} 分钟前', { n: Math.floor(diff / minute) })
  if (diff < day) return t('{n} 小时前', { n: Math.floor(diff / hour) })
  if (diff < 2 * day) return t('昨天')
  if (diff < 7 * day) return t('{n} 天前', { n: Math.floor(diff / day) })
  return new Intl.DateTimeFormat(currentLocale.value === 'en' ? 'en-US' : 'zh-CN', {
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

/** 文件名校验失败时，最多列出前三个名字，其余用「等」收尾 */
function fileList(list: string[]): string {
  const unique = [...new Set(list)]
  const names = unique.slice(0, 3).join(t('、'))
  return unique.length > 3 ? t('{names} 等', { names }) : names
}

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return

  let imported = 0
  const failed: string[] = []
  const invalid: string[] = []
  for (const file of files) {
    try {
      const entries = importEntries(JSON.parse(await file.text()), file.name)
      if (!entries.length) {
        invalid.push(file.name)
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
  if (imported)
    toast.success(
      tn('已导入 {n} 份简历', 'Imported {n} resume', 'Imported {n} resumes', imported, {
        n: imported,
      }),
    )
  if (invalid.length) {
    toast.error(
      t('{n} 个文件不是有效的简历 JSON：{names}', { n: invalid.length, names: fileList(invalid) }),
    )
  }
  if (failed.length) {
    toast.error(t('{n} 个文件导入失败：{names}', { n: failed.length, names: fileList(failed) }))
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
          <p class="mt-0.5 text-sm text-[#5b6472]">
            {{
              tn('{n} 份简历', '{n} resume', '{n} resumes', resumes.length, { n: resumes.length })
            }}
          </p>
        </div>
        <div v-if="!selectMode" class="flex flex-wrap gap-2">
          <Button variant="outline" class="flex-1 sm:flex-none" @click="fileInput?.click()"
            ><Upload />{{ t('导入 JSON') }}</Button
          >
          <TooltipButton
            :label="t('批量管理')"
            size="icon"
            class="pointer-coarse:size-11"
            :disabled="!resumes.length"
            @click="enterSelectMode"
            ><ListChecks
          /></TooltipButton>
          <Button v-if="!isDesktopRuntime()" class="flex-1 sm:flex-none" @click="openCreate(null)"
            ><FilePlus2 />{{ t('新建简历') }}</Button
          >
        </div>
        <div
          v-else
          role="group"
          :aria-label="t('批量操作')"
          class="flex flex-wrap items-center gap-2"
        >
          <TooltipButton
            :label="allSelected ? t('取消全选') : t('全选')"
            :variant="allSelected ? 'default' : 'outline'"
            size="icon"
            class="pointer-coarse:size-11"
            @click="toggleSelectAll"
          >
            <SquareCheck v-if="allSelected" />
            <SquareDashed v-else />
          </TooltipButton>
          <span class="text-sm tabular-nums text-[#5b6472]" aria-live="polite" aria-atomic="true">
            {{ t('已选 {n} 份', { n: selectedCount }) }}
          </span>
          <TooltipButton
            :label="t('批量删除')"
            variant="destructive"
            size="icon"
            class="pointer-coarse:size-11"
            :disabled="!selectedCount"
            @click="batchDeleteOpen = true"
            ><Trash2
          /></TooltipButton>
          <TooltipButton
            :label="t('退出批量管理')"
            variant="outline"
            size="icon"
            class="pointer-coarse:size-11"
            @click="exitSelectMode"
            ><X
          /></TooltipButton>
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

      <div v-if="!selectMode" class="mb-4 flex flex-wrap items-center gap-3">
        <div class="relative min-w-56 flex-1">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8f9aab]"
            aria-hidden="true"
          />
          <Input
            v-model="query"
            :aria-label="t('搜索简历')"
            :placeholder="t('搜索名称或岗位')"
            class="bg-white pl-9 pr-9"
          />
          <Button
            v-if="query"
            variant="ghost"
            size="icon-xs"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-[#475569] hover:bg-[#eef1f6] hover:text-[#172033]"
            :aria-label="t('清空关键词')"
            :title="t('清空关键词')"
            @click="query = ''"
          >
            <X />
          </Button>
        </div>
        <NativeSelect
          v-model="sort"
          :options="sortOptions"
          :aria-label="t('排序方式')"
          class="w-36 bg-white"
        />
        <Button
          variant="outline"
          size="icon-sm"
          :disabled="refreshing"
          :aria-label="t('刷新列表')"
          :title="t('刷新列表')"
          @click="refreshFromDisk()"
        >
          <RefreshCw :class="refreshing ? 'animate-spin' : ''" />
        </Button>
        <span class="ml-auto text-sm text-[#475569]">
          {{ t('显示 {shown} / {total}', { shown: visibleResumes.length, total: resumes.length }) }}
        </span>
      </div>

      <div
        v-if="visibleResumes.length"
        role="list"
        :aria-label="t('简历列表')"
        class="flex flex-col gap-2"
      >
        <ResumeCard
          v-for="r in visibleResumes"
          :key="r.id"
          :memo="r"
          :format-relative="formatRelative"
          :selectable="selectMode"
          :selected="selectedIds.has(r.id)"
          :master="r.id === masterId"
          @toggle="toggleSelect(r.id)"
          @master="toggleMaster(r.id)"
          @open="goEdit(r.id)"
          @rename="renameTarget = r"
          @copy="openCreate(r)"
          @delete="deleteTarget = r"
        />
      </div>
      <EmptyState v-else-if="!resumes.length">
        <span>{{ t('点「新建简历」开始，或导入已有 JSON。') }}</span>
      </EmptyState>
      <div
        v-else
        class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-[#c7cdd6] bg-white px-6 py-16 text-center"
      >
        <p class="text-sm font-medium text-[#172033]">{{ t('没有匹配的简历') }}</p>
        <p class="text-sm text-[#5b6472]">{{ t('换个关键词，或清空搜索后查看全部。') }}</p>
        <Button variant="outline" size="sm" @click="query = ''">{{ t('清空搜索') }}</Button>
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
        (oldId: string, newId: string) => {
          void onRenamed(oldId, newId)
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
