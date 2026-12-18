<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Copy, FolderOpen, SquarePen, X } from '@lucide/vue'
import { toast } from '~/lib/toast'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { NativeSelect } from '@/components/ui/native-select'
import { TooltipButton } from '@/components/ui/tooltip'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@ui-sdk/vue/drawer'
import {
  MCP_CLIENTS,
  getMcpStatus,
  mcpConfig,
  mcpEndpoint,
  setMcpEnabled,
  setMcpPort,
  type McpClient,
  type McpStatus,
} from '~/lib/mcp'
import {
  allowDataDirectory,
  getStorageConfig,
  isDesktopRuntime,
  openDirectory,
  pickDirectory,
  updateStorageConfig,
} from '~/lib/storage'
import { setDataDirectory } from '~/lib/resume-repo'
import { LOCALES, currentLocale, setLocale, t, type Locale } from '~/lib/i18n'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'saved', payload: { dataDirChanged: boolean }): void
}>()

const desktop = isDesktopRuntime()

const dataDir = ref('')
const exportDir = ref('')
const savedDataDir = ref('')
const busy = ref(false)

const status = ref<McpStatus>({
  enabled: false,
  running: false,
  port: 9527,
  url: null,
  error: null,
})
const client = ref<McpClient>('claude')
const clientOptions = computed(() =>
  MCP_CLIENTS.map((item) => ({ value: item.value, label: item.label })),
)
const portDraft = ref('9527')

const endpoint = computed(() => mcpEndpoint(status.value))
const configText = computed(() => mcpConfig(client.value, endpoint.value))
const enabled = computed({
  get: () => status.value.enabled,
  set: (value: boolean) => void changeEnabled(value),
})

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    const config = await getStorageConfig()
    dataDir.value = config.dataDir
    exportDir.value = config.exportDir
    savedDataDir.value = config.dataDir
    await refreshMcp()
  },
  { immediate: true },
)

async function chooseLocale(next: Locale) {
  setLocale(next)
  try {
    await updateStorageConfig({ locale: next })
  } catch {
    toast.error(t('保存语言设置失败'))
  }
}

async function refreshMcp() {
  try {
    status.value = await getMcpStatus()
    portDraft.value = String(status.value.port)
  } catch (error: any) {
    toast.error(error?.message || t('读取 MCP 状态失败'))
  }
}

async function changeEnabled(value: boolean) {
  busy.value = true
  try {
    status.value = await setMcpEnabled(value)
    portDraft.value = String(status.value.port)
    toast.success(value ? t('MCP 服务器已启动') : t('MCP 服务器已停止'))
  } catch (error: any) {
    toast.error(error?.message || t('切换 MCP 服务器失败'))
    await refreshMcp()
  } finally {
    busy.value = false
  }
}

async function applyPort() {
  const port = Number(portDraft.value)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    toast.error(t('端口需在 1024 到 65535 之间'))
    return
  }
  busy.value = true
  try {
    status.value = await setMcpPort(port)
    portDraft.value = String(status.value.port)
    toast.success(t('端口已保存'))
  } catch (error: any) {
    toast.error(error?.message || t('修改端口失败'))
    await refreshMcp()
  } finally {
    busy.value = false
  }
}

async function copyConfig() {
  try {
    await navigator.clipboard.writeText(configText.value)
    toast.success(t('已复制 MCP 配置'))
  } catch {
    toast.error(t('复制失败，请手动选择文本复制'))
  }
}

async function chooseDataDir() {
  const selected = await pickDirectory(dataDir.value)
  if (selected) dataDir.value = selected
}

async function revealDataDir() {
  const target = dataDir.value.trim()
  if (!target) {
    toast.error(t('目录不能为空'))
    return
  }
  try {
    await openDirectory(target)
  } catch (e: any) {
    toast.error(e?.message || t('打开目录失败'))
  }
}

async function chooseExportDir() {
  const selected = await pickDirectory(exportDir.value || undefined)
  if (selected) exportDir.value = selected
}

async function revealExportDir() {
  const target = exportDir.value.trim()
  if (!target) return
  try {
    await openDirectory(target)
  } catch (e: any) {
    toast.error(e?.message || t('打开目录失败'))
  }
}

async function saveStorage() {
  const nextDataDir = dataDir.value.trim()
  if (!nextDataDir) {
    toast.error(t('数据目录不能为空'))
    return
  }
  const nextExportDir = exportDir.value.trim()
  busy.value = true
  try {
    if (nextExportDir) await allowDataDirectory(nextExportDir)
    await updateStorageConfig({ exportDir: nextExportDir })
    await setDataDirectory(nextDataDir)
    toast.success(t('存储设置已保存'))
    emit('saved', { dataDirChanged: nextDataDir !== savedDataDir.value })
  } catch (e: any) {
    toast.error(e?.message || t('保存存储设置失败'))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Drawer
    :open="open"
    side="right"
    @open-change="
      (next: boolean, details: { reason: string }) => {
        // 受控：把请求的开关状态回传父组件，由父组件决定是否真的关闭
        if (!next && details.reason !== 'programmatic') emit('update:open', false)
      }
    "
  >
    <DrawerBackdrop class="bg-black/40" />
    <DrawerContent
      class="flex h-full w-[22rem] max-w-[92vw] flex-col gap-0 border-l border-border bg-background p-0 shadow-xl"
      initial-focus="content"
    >
      <div class="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <div>
          <DrawerTitle class="text-base font-semibold text-[#172033]">{{ t('设置') }}</DrawerTitle>
          <DrawerDescription class="mt-0.5 text-xs text-muted-foreground">
            {{ t('语言、MCP 服务与存储目录') }}
          </DrawerDescription>
        </div>
        <DrawerClose
          :aria-label="t('关闭设置')"
          class="rounded p-1 text-muted-foreground hover:bg-accent"
        >
          <X class="size-4" />
        </DrawerClose>
      </div>

      <div class="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4">
        <section class="space-y-3">
          <h3 class="text-sm font-medium text-[#172033]">{{ t('语言') }}</h3>
          <NativeSelect
            :model-value="currentLocale"
            :options="LOCALES"
            :aria-label="t('界面语言')"
            @update:model-value="(value: Locale) => chooseLocale(value)"
          />
        </section>

        <section class="space-y-3 border-t border-border pt-5">
          <h3 class="text-sm font-medium text-[#172033]">{{ t('MCP 服务') }}</h3>
          <div class="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
            <Switch v-model="enabled" :aria-label="t('启用 MCP 服务器')" :disabled="busy" />
            <div class="min-w-0 flex-1">
              <p class="text-sm text-[#172033]">{{ t('启用 MCP 服务器') }}</p>
              <p class="mt-0.5 text-xs text-muted-foreground">
                <span v-if="status.running">{{ t('运行中') }}</span>
                <span v-else>{{ t('已停止') }}</span>
                · {{ t('端口') }} {{ status.port }}
              </p>
              <p v-if="status.error" role="alert" class="mt-1 text-xs text-destructive">
                {{ status.error }}
              </p>
            </div>
          </div>

          <Field>
            <FieldLabel>{{ t('端口') }}</FieldLabel>
            <div class="flex gap-2">
              <Input
                v-model="portDraft"
                :aria-label="t('MCP 端口')"
                inputmode="numeric"
                placeholder="9527"
                class="min-w-0 flex-1"
              />
              <TooltipButton
                :label="t('应用端口')"
                size="icon-sm"
                :disabled="busy"
                @click="applyPort"
                ><Check
              /></TooltipButton>
            </div>
          </Field>

          <Field>
            <FieldLabel>{{ t('客户端配置') }}</FieldLabel>
            <NativeSelect
              :model-value="client"
              :options="clientOptions"
              :aria-label="t('MCP 客户端')"
              @update:model-value="(value: McpClient) => (client = value)"
            />
            <div class="flex gap-2">
              <Textarea
                :model-value="configText"
                :aria-label="t('MCP 配置')"
                readonly
                rows="5"
                class="min-w-0 flex-1 font-mono text-xs"
              />
              <TooltipButton :label="t('复制配置')" size="icon-sm" @click="copyConfig"
                ><Copy
              /></TooltipButton>
            </div>
          </Field>
        </section>

        <section class="space-y-3 border-t border-border pt-5">
          <h3 class="text-sm font-medium text-[#172033]">{{ t('存储') }}</h3>

          <Field>
            <FieldLabel>{{ t('数据目录') }}</FieldLabel>
            <div class="flex gap-2">
              <div
                class="flex min-h-9 min-w-0 flex-1 items-center px-0.5 py-1.5 text-sm break-all select-all"
                :class="dataDir ? '' : 'text-muted-foreground'"
                :title="dataDir"
              >
                {{ dataDir || t('未设置') }}
              </div>
              <TooltipButton
                v-if="desktop"
                :label="t('修改数据目录')"
                size="icon-sm"
                @click="chooseDataDir"
                ><SquarePen
              /></TooltipButton>
              <TooltipButton
                v-if="desktop"
                :label="t('打开数据目录')"
                size="icon-sm"
                @click="revealDataDir"
                ><FolderOpen
              /></TooltipButton>
            </div>
          </Field>

          <Field>
            <FieldLabel>{{ t('导出目录') }}</FieldLabel>
            <div class="flex gap-2">
              <div
                class="flex min-h-9 min-w-0 flex-1 items-center px-0.5 py-1.5 text-sm break-all select-all"
                :class="exportDir ? '' : 'text-muted-foreground'"
                :title="exportDir || t('系统下载文件夹')"
              >
                {{ exportDir || t('系统下载文件夹') }}
              </div>
              <TooltipButton
                v-if="desktop"
                :label="t('修改导出目录')"
                size="icon-sm"
                @click="chooseExportDir"
                ><SquarePen
              /></TooltipButton>
              <TooltipButton
                v-if="desktop"
                :label="t('打开导出目录')"
                size="icon-sm"
                :disabled="!exportDir.trim()"
                @click="revealExportDir"
                ><FolderOpen
              /></TooltipButton>
            </div>
          </Field>

          <div class="flex justify-end">
            <Button :disabled="busy" @click="saveStorage">{{ t('保存存储设置') }}</Button>
          </div>
        </section>
      </div>
    </DrawerContent>
  </Drawer>
</template>
