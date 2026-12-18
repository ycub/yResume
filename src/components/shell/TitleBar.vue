<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { Copy, Minus, Settings, Square, X } from '@lucide/vue'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { Menubar } from '@/components/ui/menubar'
import { Button } from '@/components/ui/button'
import { TooltipButton } from '@/components/ui/tooltip'
import { t } from '~/lib/i18n'

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'import'): void
  (e: 'about'): void
  (e: 'settings'): void
}>()

const appIcon = '/favicon.svg'
const appWindow = getCurrentWindow()
const maximized = ref(false)
let unlistenResize: (() => void) | null = null

async function syncMaximized() {
  try {
    maximized.value = await appWindow.isMaximized()
  } catch {
    maximized.value = false
  }
}

onMounted(async () => {
  await syncMaximized()
  unlistenResize = await appWindow.onResized(() => void syncMaximized())
})

onBeforeUnmount(() => {
  unlistenResize?.()
})

async function minimize() {
  await appWindow.minimize()
}

async function toggleMaximize() {
  await appWindow.toggleMaximize()
  await syncMaximized()
}

async function close() {
  await appWindow.close()
}

function onFile(value: string) {
  if (value === 'new') emit('create')
  else if (value === 'import') emit('import')
}
</script>

<template>
  <header
    class="flex h-9 shrink-0 select-none items-center border-b border-[#e3e5e8] bg-[#f8f9fa] pl-2 text-[#3f4652]"
    data-tauri-drag-region="deep"
  >
    <div class="flex shrink-0 items-center pr-1">
      <img :src="appIcon" alt="yResume" class="size-4" />
    </div>

    <Menubar class="ml-2">
      <Menu @action="onFile">
        <MenuTrigger plain>{{ t('文件') }}</MenuTrigger>
        <MenuContent side="bottom" align="start" :side-offset="2">
          <MenuItem value="new">{{ t('新建简历') }}</MenuItem>
          <MenuItem value="import">{{ t('导入简历') }}</MenuItem>
        </MenuContent>
      </Menu>
      <Button
        variant="ghost"
        size="sm"
        class="h-7 rounded px-2 text-[13px] font-normal"
        @click="emit('about')"
      >
        {{ t('关于') }}
      </Button>
    </Menubar>

    <div class="h-full min-w-4 flex-1" data-tauri-drag-region="deep" />

    <div class="flex h-full shrink-0 items-center gap-0.5 pr-1">
      <TooltipButton :label="t('设置')" variant="ghost" size="icon-sm" @click="emit('settings')">
        <Settings />
      </TooltipButton>
    </div>

    <div class="flex h-full shrink-0 items-stretch">
      <button
        type="button"
        class="inline-flex w-11 items-center justify-center text-[#5b6270] transition-colors hover:bg-[#e6e9ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c7cdd6]"
        :aria-label="t('最小化')"
        :title="t('最小化')"
        @click="minimize"
      >
        <Minus class="size-4" />
      </button>
      <button
        type="button"
        class="inline-flex w-11 items-center justify-center text-[#5b6270] transition-colors hover:bg-[#e6e9ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c7cdd6]"
        :aria-label="maximized ? t('还原') : t('最大化')"
        :title="maximized ? t('还原') : t('最大化')"
        @click="toggleMaximize"
      >
        <Copy v-if="maximized" class="size-3.5" />
        <Square v-else class="size-3.5" />
      </button>
      <button
        type="button"
        class="inline-flex w-11 items-center justify-center text-[#5b6270] transition-colors hover:bg-[#e81123] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c7cdd6]"
        :aria-label="t('关闭')"
        :title="t('关闭')"
        @click="close"
      >
        <X class="size-4" />
      </button>
    </div>
  </header>
</template>
