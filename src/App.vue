<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import { toast } from '~/lib/toast'
import { useRoute, useRouter } from 'vue-router'
import { Toaster } from '@/components/ui/toast'
import TitleBar from '~/components/shell/TitleBar.vue'
import ResumeTabs from '~/components/editor/ResumeTabs.vue'
import AboutDialog from '~/components/settings/AboutDialog.vue'
import SettingsDrawer from '~/components/settings/SettingsDrawer.vue'
import { flushActiveAutosave } from '~/composables/useAutosave'
import { requestCreateResume } from '~/composables/useCreateResume'
import { requestImportResume } from '~/composables/useFileActions'
import { useViewport } from '~/composables/useViewport'
import { startRenderTaskListener } from '~/lib/mcp-render'
import { isDesktopRuntime, isMobileRuntime } from '~/lib/storage'
import { t } from '~/lib/i18n'

const route = useRoute()
const router = useRouter()
useViewport()
let unlistenClose: (() => void) | null = null
let unlistenRenderTasks: (() => void) | null = null
let closing = false
const aboutOpen = ref(false)
const settingsOpen = ref(false)

/** 数据目录切换后整个会话都要按新目录重新初始化 */
async function onStorageSaved({ dataDirChanged }: { dataDirChanged: boolean }) {
  if (!dataDirChanged) return
  try {
    await flushActiveAutosave()
  } catch {}
  if (route.path !== '/') await router.push('/')
  window.location.reload()
}

async function onCreateResume() {
  if (route.path !== '/') await router.push('/')
  requestCreateResume()
}

function onImportResume() {
  requestImportResume()
}

onMounted(async () => {
  // 浏览器预览没有 Tauri 窗口；移动端没有桌面窗口关闭事件——都跳过
  if (!isDesktopRuntime() || isMobileRuntime()) return
  unlistenRenderTasks = await startRenderTaskListener()
  unlistenClose = await getCurrentWebviewWindow().onCloseRequested(async (event) => {
    if (closing) return
    closing = true
    event.preventDefault()
    try {
      await flushActiveAutosave()
    } catch (e) {
      closing = false
      toast.error(e instanceof Error ? e.message : t('保存失败，请重试后再关闭'))
      return
    }
    await getCurrentWebviewWindow().destroy()
  })
})

onBeforeUnmount(() => {
  unlistenRenderTasks?.()
  unlistenClose?.()
})
</script>

<template>
  <div
    class="app-shell flex flex-col overflow-hidden bg-[#f4f5f7] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    :style="{ height: 'calc(var(--app-height) - var(--keyboard-inset, 0px))' }"
  >
    <TitleBar
      v-if="isDesktopRuntime() && !isMobileRuntime()"
      @about="aboutOpen = true"
      @settings="settingsOpen = true"
      @create="onCreateResume"
      @import="onImportResume"
    />
    <ResumeTabs />
    <div class="flex min-h-0 flex-1">
      <RouterView v-slot="{ Component }">
        <Suspense v-if="Component">
          <component :is="Component" :key="route.fullPath" />
          <template #fallback
            ><div class="flex h-full items-center justify-center text-sm text-[#6b7280]">
              {{ t('加载中…') }}
            </div></template
          >
        </Suspense>
      </RouterView>
    </div>
  </div>
  <Toaster />
  <AboutDialog v-model:open="aboutOpen" />
  <SettingsDrawer v-model:open="settingsOpen" @saved="onStorageSaved" />
</template>
