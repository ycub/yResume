<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ExternalLink } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { isDesktopRuntime } from '~/lib/storage'
import { REPO_URL } from '~/lib/app-links'
import { t } from '~/lib/i18n'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()

const version = ref('')
const runtime = computed(() =>
  isDesktopRuntime() ? t('Windows 桌面版（Tauri）') : t('浏览器预览'),
)

watch(
  () => props.open,
  async (open) => {
    if (!open || version.value) return
    if (!isDesktopRuntime()) {
      version.value = __APP_VERSION__
      return
    }
    try {
      const { getVersion } = await import('@tauri-apps/api/app')
      version.value = await getVersion()
    } catch {
      version.value = __APP_VERSION__
    }
  },
)

async function openRepo() {
  if (!isDesktopRuntime()) {
    window.open(REPO_URL, '_blank', 'noopener')
    return
  }
  const { openUrl } = await import('@tauri-apps/plugin-opener')
  await openUrl(REPO_URL)
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t('关于 yResume') }}</DialogTitle>
        <DialogDescription>{{ t('本地优先的简历制作工具') }}</DialogDescription>
      </DialogHeader>

      <dl class="grid grid-cols-[5rem_1fr] items-baseline gap-x-3 gap-y-2.5 py-1 text-sm">
        <dt class="text-muted-foreground">{{ t('版本') }}</dt>
        <dd class="font-mono text-[#172033]">{{ version || t('读取中…') }}</dd>
        <dt class="text-muted-foreground">{{ t('运行环境') }}</dt>
        <dd class="text-[#172033]">{{ runtime }}</dd>
        <dt class="text-muted-foreground">{{ t('技术栈') }}</dt>
        <dd class="text-[#172033]">Tauri 2 · Vue 3 · TypeScript</dd>
        <dt class="text-muted-foreground">{{ t('许可证') }}</dt>
        <dd class="text-[#172033]">MIT</dd>
      </dl>

      <div class="flex items-center justify-between gap-3 border-t border-border pt-3">
        <Button variant="outline" size="sm" :aria-label="t('打开 GitHub 仓库')" @click="openRepo">
          <ExternalLink />{{ t('GitHub 仓库') }}
        </Button>
        <Button size="sm" @click="emit('update:open', false)">{{ t('关闭') }}</Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
