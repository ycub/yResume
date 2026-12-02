<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Copy } from '@lucide/vue'
import { toast } from '@ui-sdk/vue/toast'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  getMcpStatus,
  mcpConfig,
  mcpEndpoint,
  setMcpEnabled,
  setMcpPort,
  type McpClient,
  type McpStatus,
} from '~/lib/mcp'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()

const status = ref<McpStatus>({
  enabled: false,
  running: false,
  port: 9127,
  url: null,
  error: null,
})
const client = ref<McpClient>('claude')
const portDraft = ref('9127')
const busy = ref(false)

const endpoint = computed(() => mcpEndpoint(status.value))
const configText = computed(() => mcpConfig(client.value, endpoint.value))

const enabled = computed({
  get: () => status.value.enabled,
  set: (value: boolean) => {
    void changeEnabled(value)
  },
})

watch(
  () => props.open,
  async (open) => {
    if (open) await refresh()
  },
  { immediate: true },
)

async function refresh() {
  try {
    status.value = await getMcpStatus()
    portDraft.value = String(status.value.port)
  } catch (error: any) {
    toast.error(error?.message || '读取 MCP 状态失败')
  }
}

async function changeEnabled(value: boolean) {
  busy.value = true
  try {
    status.value = await setMcpEnabled(value)
    portDraft.value = String(status.value.port)
    toast.success(value ? 'MCP 服务器已启动' : 'MCP 服务器已停止')
  } catch (error: any) {
    toast.error(error?.message || '切换 MCP 服务器失败')
    await refresh()
  } finally {
    busy.value = false
  }
}

async function applyPort() {
  const port = Number(portDraft.value)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    toast.error('端口需在 1024 到 65535 之间')
    return
  }
  busy.value = true
  try {
    status.value = await setMcpPort(port)
    portDraft.value = String(status.value.port)
    toast.success('端口已保存')
  } catch (error: any) {
    toast.error(error?.message || '修改端口失败')
    await refresh()
  } finally {
    busy.value = false
  }
}

async function copyConfig() {
  try {
    await navigator.clipboard.writeText(configText.value)
    toast.success('已复制 MCP 配置')
  } catch {
    toast.error('复制失败，请手动选择文本复制')
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>MCP Server</DialogTitle>
        <DialogDescription>
          让 Claude Code、Codex 等 AI 助手通过本地 HTTP 管理 yResume 简历。服务仅监听 127.0.0.1。
        </DialogDescription>
      </DialogHeader>

      <div class="grid gap-5 py-2">
        <div
          class="flex items-center gap-3 rounded-lg border border-[#e3e5e8] bg-[#f7f9fc] px-3 py-3"
        >
          <Switch v-model="enabled" aria-label="启用 MCP 服务器" :disabled="busy" />
          <div class="min-w-0 flex-1">
            <p class="text-sm font-medium text-[#172033]">启用 MCP 服务器</p>
            <p class="mt-0.5 text-xs text-[#5b6472]">
              <span v-if="status.running">运行中</span>
              <span v-else>已停止</span>
              · 端口 {{ status.port }}
            </p>
            <p v-if="status.error" role="alert" class="mt-1 text-xs text-destructive">
              {{ status.error }}
            </p>
          </div>
        </div>

        <Field>
          <FieldLabel>端口</FieldLabel>
          <div class="flex gap-2">
            <Input
              v-model="portDraft"
              aria-label="MCP 端口"
              inputmode="numeric"
              placeholder="9127"
              class="min-w-0 flex-1"
            />
            <Button variant="outline" :disabled="busy" @click="applyPort">应用端口</Button>
          </div>
        </Field>

        <Field>
          <FieldLabel>MCP 配置</FieldLabel>
          <ToggleGroup v-model="client" variant="outline" size="sm" aria-label="MCP 客户端">
            <ToggleGroupItem value="claude">Claude Code</ToggleGroupItem>
            <ToggleGroupItem value="codex">Codex</ToggleGroupItem>
            <ToggleGroupItem value="manual">Manual</ToggleGroupItem>
          </ToggleGroup>
          <div class="flex gap-2">
            <Input
              :model-value="configText"
              aria-label="MCP 配置"
              readonly
              class="min-w-0 flex-1 font-mono text-xs"
            />
            <Button variant="outline" aria-label="复制配置" @click="copyConfig">
              <Copy />复制
            </Button>
          </div>
        </Field>
      </div>

      <div class="flex justify-end">
        <Button variant="outline" @click="emit('update:open', false)">完成</Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
