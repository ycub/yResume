<script setup lang="ts">
import { computed, ref } from 'vue'
import { ImagePlus, Trash2 } from '@lucide/vue'
import {
  FileInput,
  FileInputTrigger,
  type FileInputChange,
  type FileRejection,
} from '@ui-sdk/vue/file-input'
import type { ResumeData } from '../../lib/resume-model'
import { INFO_PRESETS } from '../../lib/resume-model'
import { t } from '~/lib/i18n'
import { Input } from '@/components/ui/input'
import MarkdownEditor from './MarkdownEditor.vue'
import { Switch } from '@/components/ui/switch'
import { Field, FieldLabel } from '@/components/ui/field'
import AddPicker from './AddPicker.vue'
import InfoItemCard from './InfoItemCard.vue'
import PhotoCropDialog from './PhotoCropDialog.vue'
import { iconComponent } from '../resume/parts/info-icons'
import {
  HEADER_INFO_LAYOUTS,
  HEADER_PHOTOS,
  resolveTheme,
  type HeaderInfoLayout,
  type ResumeHeaderPhoto,
  type ResumeHeaderStyle,
} from '../../lib/resume-theme'

const props = defineProps<{ data: ResumeData; editor: any }>()
const resolved = computed(() => resolveTheme(props.data.theme))

const photoFiles = ref<File[]>([])
const photoError = ref('')
const PHOTO_MAX_BYTES = 10 * 1024 * 1024
const cropOpen = ref(false)
const cropSrc = ref('')

function readImageDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function onPhotoPicked(value: File[]) {
  const file = value[0]
  if (!file) return
  // 读完立刻清空，再次选择同一张图也能触发
  photoFiles.value = []
  photoError.value = ''
  try {
    cropSrc.value = await readImageDataUrl(file)
    cropOpen.value = true
  } catch {
    photoError.value = t('图片读取失败，请换一张')
  }
}

function photoAnnouncement(change: FileInputChange) {
  return change.added.length ? t('已选择照片，请裁剪') : null
}

function onPhotoRejected(rejected: FileRejection[]) {
  photoError.value = ''
  for (const item of rejected) {
    if (item.reasons.includes('file-type')) {
      photoError.value = t('请选择 JPG、PNG 或 WebP 图片')
      return
    }
    if (item.reasons.includes('file-too-large')) {
      photoError.value = t('图片不能超过 10MB')
      return
    }
  }
}

function onPhotoCropped(dataUrl: string) {
  props.editor.setPhoto(dataUrl)
  cropOpen.value = false
  cropSrc.value = ''
}

function setShowLabels(value: boolean) {
  if (resolved.value.showInfoLabels === value) return
  props.editor.setTheme({ showInfoLabels: value })
}

function setShowIcons(value: boolean) {
  if (resolved.value.showInfoIcons === value) return
  props.editor.setTheme({ showInfoIcons: value })
}

const HEADER_LAYOUTS = computed<{ value: ResumeHeaderStyle; label: string }[]>(() => [
  { value: 'left', label: t('左对齐') },
  { value: 'center', label: t('居中') },
  { value: 'right', label: t('右对齐') },
])

function setHeaderStyle(value: ResumeHeaderStyle) {
  if (resolved.value.headerStyle === value) return
  props.editor.setTheme({ headerStyle: value })
}

function setHeaderPhoto(value: ResumeHeaderPhoto) {
  if (resolved.value.headerPhoto === value) return
  props.editor.setTheme({ headerPhoto: value })
}

function setHeaderInfoLayout(value: HeaderInfoLayout) {
  if (resolved.value.headerInfoLayout === value) return
  props.editor.setTheme({ headerInfoLayout: value })
}
</script>

<template>
  <div class="space-y-3">
    <PhotoCropDialog
      :open="cropOpen"
      :src="cropSrc"
      @update:open="cropOpen = $event"
      @cropped="onPhotoCropped"
    />
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{ t('姓名') }}</FieldLabel>
      <Input v-model="data.name" :placeholder="t('姓名')" />
    </Field>
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{ t('照片') }}</FieldLabel>
      <div class="flex items-start gap-3">
        <div class="group relative shrink-0">
          <FileInput
            v-model:value="photoFiles"
            accept="image/jpeg,image/png,image/webp"
            :max-size="PHOTO_MAX_BYTES"
            :announcement="photoAnnouncement"
            @value-change="onPhotoPicked"
            @reject="onPhotoRejected"
          >
            <FileInputTrigger
              type="button"
              class="relative flex size-20 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border text-[11px] leading-none transition-colors focus-visible:ring-2 focus-visible:ring-[#1f2937]/30 focus-visible:outline-none"
              :class="
                data.photo
                  ? 'border-[#e3e5e8] bg-white'
                  : 'border-dashed border-[#c7cdd6] bg-[#fafbfc] text-[#9ca3af] hover:border-[#1f2937] hover:text-[#1f2937]'
              "
              :aria-label="data.photo ? t('更换照片') : t('上传照片')"
            >
              <template v-if="data.photo">
                <img :src="data.photo" :alt="t('照片预览')" class="size-full object-cover" />
                <span
                  class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                  >{{ t('更换照片') }}</span
                >
              </template>
              <template v-else>
                <ImagePlus class="size-5" aria-hidden="true" />
                <span>{{ t('上传照片') }}</span>
              </template>
            </FileInputTrigger>
          </FileInput>
          <button
            v-if="data.photo"
            type="button"
            class="absolute -top-1.5 -right-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-[#1f2937] text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-destructive pointer-coarse:opacity-100"
            :aria-label="t('移除照片')"
            :title="t('移除照片')"
            @click="editor.setPhoto('')"
          >
            <Trash2 class="size-3" aria-hidden="true" />
          </button>
        </div>
        <div class="flex min-w-0 flex-col items-start gap-1 pt-1">
          <span v-if="photoError" class="text-xs text-destructive">{{ photoError }}</span>
          <span v-else-if="!data.photo" class="text-xs text-muted-foreground">{{
            t('JPG / PNG / WebP，不超过 10MB')
          }}</span>
        </div>
      </div>
    </Field>
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{ t('求职意向') }}</FieldLabel>
      <Input v-model="data.role" :placeholder="t('如：前端开发工程师')" />
    </Field>

    <Field v-if="resolved.layout !== 'columns'">
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{ t('头部布局') }}</FieldLabel>
      <div class="grid min-w-0 gap-2" role="group" :aria-label="t('头部布局')">
        <div class="grid min-w-0 grid-cols-3 gap-1.5" role="group" :aria-label="t('文字对齐')">
          <button
            v-for="layout in HEADER_LAYOUTS"
            :key="layout.value"
            type="button"
            class="min-w-0 whitespace-nowrap rounded-md border px-1.5 py-1.5 text-[11px] leading-none transition-colors"
            :class="
              resolved.headerStyle === layout.value
                ? 'border-[#1f2937] bg-[#f4f5f7] text-[#111827]'
                : 'border-[#e3e5e8] bg-white text-[#6b7280] hover:border-[#c7cdd6]'
            "
            :aria-label="t('文字对齐：{value}', { value: layout.label })"
            :aria-pressed="resolved.headerStyle === layout.value"
            @click="setHeaderStyle(layout.value)"
          >
            {{ layout.label }}
          </button>
        </div>
        <div class="grid min-w-0 grid-cols-3 gap-1.5" role="group" :aria-label="t('照片位置')">
          <button
            v-for="photo in HEADER_PHOTOS"
            :key="photo.value"
            type="button"
            class="flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-1.5 text-[11px] leading-none transition-colors"
            :class="
              resolved.headerPhoto === photo.value
                ? 'border-[#1f2937] bg-[#f4f5f7] text-[#111827]'
                : 'border-[#e3e5e8] bg-white text-[#6b7280] hover:border-[#c7cdd6]'
            "
            :aria-label="t('照片位置：{value}', { value: photo.label })"
            :aria-pressed="resolved.headerPhoto === photo.value"
            @click="setHeaderPhoto(photo.value)"
          >
            <span class="photo-glyph" :class="`photo-glyph-${photo.value}`" aria-hidden="true"
              ><i></i></span
            >{{ photo.label }}
          </button>
        </div>
        <div class="grid min-w-0 grid-cols-3 gap-1.5" role="group" :aria-label="t('信息排列')">
          <button
            v-for="info in HEADER_INFO_LAYOUTS"
            :key="info.value"
            type="button"
            class="min-w-0 whitespace-nowrap rounded-md border px-1.5 py-1.5 text-[11px] leading-none transition-colors"
            :class="
              resolved.headerInfoLayout === info.value
                ? 'border-[#1f2937] bg-[#f4f5f7] text-[#111827]'
                : 'border-[#e3e5e8] bg-white text-[#6b7280] hover:border-[#c7cdd6]'
            "
            :aria-label="t('信息排列：{value}', { value: info.label })"
            :aria-pressed="resolved.headerInfoLayout === info.value"
            @click="setHeaderInfoLayout(info.value)"
          >
            {{ info.label }}
          </button>
        </div>
      </div>
    </Field>

    <div>
      <p class="mb-1.5 text-xs text-muted-foreground" :title="t('可用右侧箭头调整顺序')">
        {{ t('更多信息') }}
      </p>
      <div
        class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-[#e3e5e8] bg-[#f7f9fc] px-2 py-1.5"
      >
        <label
          class="flex min-w-0 cursor-pointer items-center justify-between gap-1 whitespace-nowrap text-xs text-muted-foreground"
          :title="t('在简历中显示信息图标')"
        >
          <span>{{ t('图标') }}</span>
          <Switch
            :model-value="resolved.showInfoIcons"
            :aria-label="t('显示信息图标')"
            @update:model-value="(v: boolean) => setShowIcons(v)"
          />
        </label>
        <label
          class="flex min-w-0 cursor-pointer items-center justify-between gap-1 whitespace-nowrap text-xs text-muted-foreground"
          :title="t('在简历中显示信息名称')"
        >
          <span>{{ t('名称') }}</span>
          <Switch
            :model-value="resolved.showInfoLabels"
            :aria-label="t('显示信息名称')"
            @update:model-value="(v: boolean) => setShowLabels(v)"
          />
        </label>
      </div>
      <div class="divide-y divide-border">
        <InfoItemCard
          v-for="(item, i) in data.infos"
          :key="i"
          :item="item"
          :index="i"
          :total="data.infos.length"
          :labels-visible="resolved.showInfoLabels"
          :theme="data.theme"
          :editor="editor"
        />
      </div>
      <AddPicker
        class="mt-2"
        :label="t('添加信息')"
        :items="
          INFO_PRESETS.map((p) => ({
            key: p.label,
            label: t(p.label),
            icon: iconComponent(p.icon),
          }))
        "
        :fallback="t('自定义信息')"
        @select="(key) => editor.addInfo(INFO_PRESETS.find((p) => p.label === key))"
        @fallback="editor.addInfo()"
      />
    </div>

    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">{{
        t('一句话总结')
      }}</FieldLabel>
      <MarkdownEditor
        v-model="data.summary"
        class="min-h-20"
        :placeholder="t('用一段话概括你的优势')"
      />
    </Field>
  </div>
</template>

<style scoped>
.photo-glyph {
  display: inline-flex;
  width: 12px;
  height: 12px;
  align-items: flex-end;
  justify-content: center;
  border: 1px solid currentColor;
  border-radius: 2px;
  opacity: 0.75;
}
.photo-glyph i {
  display: block;
  width: 5px;
  height: 7px;
  border-radius: 1px;
  background: currentColor;
}
.photo-glyph-left i {
  margin: 0 auto 1px 1px;
}
.photo-glyph-right i {
  margin: 0 1px 1px auto;
}
.photo-glyph-top {
  align-items: flex-start;
}
.photo-glyph-top i {
  width: 6px;
  height: 4px;
  margin: 1px auto 0;
}
</style>
