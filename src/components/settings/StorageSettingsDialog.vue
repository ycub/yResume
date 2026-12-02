<script setup lang="ts">
import { ref, watch } from 'vue'
import { toast } from '@ui-sdk/vue/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getStorageConfig, isDesktopRuntime, openDirectory, pickDirectory } from '~/lib/storage'
import { setDataDirectory } from '~/lib/resume-repo'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'saved'): void
}>()

const desktop = isDesktopRuntime()
const dataDir = ref('')
const busy = ref(false)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    const config = await getStorageConfig()
    dataDir.value = config.dataDir
  },
  { immediate: true },
)

async function chooseDir() {
  const selected = await pickDirectory(dataDir.value)
  if (selected) dataDir.value = selected
}

async function revealDir() {
  const target = dataDir.value.trim()
  if (!target) {
    toast.error('目录不能为空')
    return
  }
  try {
    await openDirectory(target)
  } catch (e: any) {
    toast.error(e?.message || '打开目录失败')
  }
}

async function save() {
  const nextDataDir = dataDir.value.trim()
  if (!nextDataDir) {
    toast.error('数据目录不能为空')
    return
  }
  busy.value = true
  try {
    await setDataDirectory(nextDataDir)
    toast.success('存储设置已保存')
    emit('saved')
    emit('update:open', false)
  } catch (e: any) {
    toast.error(e?.message || '保存存储设置失败')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>存储设置</DialogTitle>
        <DialogDescription>
          数据目录保存简历 JSON 与索引。切换数据目录会复制已有简历，原目录不会被删除。
        </DialogDescription>
      </DialogHeader>

      <div class="grid gap-5 py-2">
        <Field>
          <FieldLabel>数据目录</FieldLabel>
          <div class="flex gap-2">
            <Input v-model="dataDir" class="min-w-0 flex-1" placeholder="简历数据目录" />
            <Button v-if="desktop" variant="outline" @click="chooseDir">选择目录</Button>
            <Button v-if="desktop" variant="outline" @click="revealDir">打开目录</Button>
          </div>
        </Field>
      </div>

      <DialogFooter>
        <Button variant="outline" :disabled="busy" @click="emit('update:open', false)">取消</Button>
        <Button :disabled="busy" @click="save">保存</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
