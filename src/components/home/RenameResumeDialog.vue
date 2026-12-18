<script setup lang="ts">
import { ref, watch } from 'vue'
import { toast } from '~/lib/toast'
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
import { renameResume, resumeFileNameError, type ResumeMeta } from '~/lib/resume-repo'
import { t } from '~/lib/i18n'

const props = defineProps<{ open: boolean; target: ResumeMeta | null }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'renamed', oldId: string, newId: string): void
}>()

const name = ref('')
const renaming = ref(false)

watch(
  () => props.open,
  (open) => {
    if (open) name.value = props.target?.id || ''
  },
  { immediate: true },
)

function onEnter(e: KeyboardEvent) {
  if (!e.isComposing) submit()
}

async function submit() {
  const target = props.target
  if (!target) return
  const next = name.value.trim()
  if (next === target.id) {
    emit('update:open', false)
    return
  }
  const invalid = resumeFileNameError(next)
  if (invalid) {
    toast.error(invalid)
    return
  }
  renaming.value = true
  try {
    const finalId = await renameResume(target.id, next)
    emit('update:open', false)
    emit('renamed', target.id, finalId)
    toast.success(t('已重命名为「{name}」', { name: finalId }))
  } catch (e: any) {
    toast.error(e?.message || t('重命名失败'))
  } finally {
    renaming.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="sm:max-w-md">
      <DialogHeader
        ><DialogTitle>{{ t('重命名简历') }}</DialogTitle>
        <DialogDescription>{{
          t('文件名用于标识简历，也作为导出文件的名称。')
        }}</DialogDescription></DialogHeader
      >
      <div class="py-2">
        <Field>
          <FieldLabel class="text-xs font-normal text-muted-foreground">{{
            t('文件名')
          }}</FieldLabel>
          <Input v-model="name" autofocus @keydown.enter="onEnter" />
        </Field>
      </div>
      <DialogFooter
        ><Button variant="outline" @click="emit('update:open', false)">{{ t('取消') }}</Button
        ><Button :disabled="renaming" @click="submit">{{ t('保存') }}</Button></DialogFooter
      >
    </DialogContent>
  </Dialog>
</template>
