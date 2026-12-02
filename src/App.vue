<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import { toast } from '@ui-sdk/vue/toast'
import { useRoute } from 'vue-router'
import { Toaster } from '@/components/ui/toast'
import ResumeTabs from '~/components/editor/ResumeTabs.vue'
import { flushActiveAutosave } from '~/composables/useAutosave'
import { useViewport } from '~/composables/useViewport'
import { isDesktopRuntime, isMobileRuntime } from '~/lib/storage'

const route = useRoute()
useViewport()
let unlistenClose: (() => void) | null = null
let closing = false

onMounted(async () => {
  // 浏览器预览没有 Tauri 窗口；移动端没有桌面窗口关闭事件——都跳过
  if (!isDesktopRuntime() || isMobileRuntime()) return
  unlistenClose = await getCurrentWebviewWindow().onCloseRequested(async (event) => {
    if (closing) return
    closing = true
    event.preventDefault()
    try {
      await flushActiveAutosave()
    } catch (e) {
      closing = false
      toast.error(e instanceof Error ? e.message : '保存失败，请重试后再关闭')
      return
    }
    await getCurrentWebviewWindow().destroy()
  })
})

onBeforeUnmount(() => unlistenClose?.())
</script>

<template>
  <div
    class="app-shell flex flex-col overflow-hidden bg-[#f4f5f7] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    :style="{ height: 'calc(var(--app-height) - var(--keyboard-inset, 0px))' }"
  >
    <ResumeTabs />
    <div class="flex min-h-0 flex-1">
      <RouterView v-slot="{ Component }">
        <Suspense v-if="Component">
          <component :is="Component" :key="route.fullPath" />
          <template #fallback
            ><div class="flex h-full items-center justify-center text-sm text-[#6b7280]">
              加载中…
            </div></template
          >
        </Suspense>
      </RouterView>
    </div>
  </div>
  <Toaster />
</template>
