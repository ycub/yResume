<script setup lang="ts">
import { ref, watch } from 'vue'
import { cropImage } from '@ui-sdk/vue/image'
import {
  ImageCropper,
  ImageCropperImage,
  ImageCropperRotate,
  ImageCropperSelection,
  ImageCropperViewport,
  ImageCropperZoom,
  type ImageCrop,
} from '@ui-sdk/vue/image-cropper'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { t } from '~/lib/i18n'

/** 简历照片的竖版比例（单栏 100×140）。裁剪框固定此比例，用户拖动/缩放照片取景。 */
const PHOTO_ASPECT = 5 / 7

const props = defineProps<{ open: boolean; src: string }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'cropped', dataUrl: string): void
}>()

const crop = ref<ImageCrop>()
const busy = ref(false)

watch(
  () => props.open,
  (opened) => {
    if (opened) {
      crop.value = undefined
      busy.value = false
    }
  },
)

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function confirm() {
  if (!props.src || !crop.value || busy.value) return
  busy.value = true
  try {
    const file = await cropImage(props.src, crop.value, {
      type: 'image/jpeg',
      quality: 0.86,
      width: 480,
    })
    emit('cropped', await fileToDataUrl(file))
    emit('update:open', false)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="photo-crop-dialog sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t('裁剪照片') }}</DialogTitle>
        <DialogDescription>{{ t('拖动或缩放照片，选择要保留的竖版区域。') }}</DialogDescription>
      </DialogHeader>

      <ImageCropper
        v-if="src"
        v-model:crop="crop"
        :aria-label="t('裁剪照片')"
        :src="src"
        mode="frame"
        :aspect-ratio="PHOTO_ASPECT"
        :max-zoom="4"
        :min-width="40"
        :min-height="40"
      >
        <ImageCropperViewport class="photo-crop__viewport">
          <ImageCropperImage :alt="t('待裁剪照片')" />
          <ImageCropperSelection class="photo-crop__selection" />
        </ImageCropperViewport>
        <div class="photo-crop__controls">
          <ImageCropperZoom class="photo-crop__zoom" :aria-label="t('缩放')" />
          <ImageCropperRotate class="photo-crop__rotate">{{ t('旋转') }}</ImageCropperRotate>
        </div>
      </ImageCropper>

      <DialogFooter>
        <Button variant="outline" @click="emit('update:open', false)">{{ t('取消') }}</Button>
        <Button :disabled="!crop || busy" @click="confirm">{{
          busy ? t('处理中…') : t('使用照片')
        }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.photo-crop-dialog {
  width: min(28rem, calc(100vw - 1rem));
  max-width: none;
  max-height: calc(100dvh - 1rem - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  padding: 1rem;
}
.photo-crop__viewport {
  margin: 0 auto;
  width: min(100%, calc((100dvh - 17rem) * 5 / 7));
  min-width: 12rem;
  aspect-ratio: 5 / 7;
  border-radius: 8px;
  background: #f3f4f6;
}
.photo-crop__selection {
  border-radius: 4px;
  outline: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 0 0 9999px rgba(17, 24, 39, 0.45);
}
.photo-crop__controls {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}
.photo-crop__zoom {
  flex: 1;
}
.photo-crop__rotate {
  flex: none;
  height: 2rem;
  border: 1px solid var(--border, #e3e5e8);
  border-radius: 6px;
  padding: 0 10px;
  font-size: 12px;
  color: #374151;
  background: #fff;
}
.photo-crop__rotate:hover {
  background: #f4f5f7;
}
</style>
