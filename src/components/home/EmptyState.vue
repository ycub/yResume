<script setup lang="ts">
import { t } from '~/lib/i18n'
</script>

<template>
  <div
    class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[#c7cdd6] bg-white/70 px-6 py-16 text-center"
  >
    <svg viewBox="0 0 32 32" class="size-10" aria-hidden="true">
      <path
        d="M7 3h13l5 5v21H7z"
        fill="#ffffff"
        stroke="#8f9aab"
        stroke-width="1.5"
        stroke-linejoin="round"
      />
      <path
        d="M20 3v5h5"
        fill="#eef1f6"
        stroke="#8f9aab"
        stroke-width="1.5"
        stroke-linejoin="round"
      />
      <path
        d="M11 13h10M11 17h10M11 21h6"
        stroke="#b9c2cf"
        stroke-width="1.5"
        stroke-linecap="round"
      />
    </svg>
    <p class="text-sm font-medium text-[#172033]">{{ t('还没有简历。') }}</p>
    <div class="text-sm text-[#5b6472]"><slot /></div>
  </div>
</template>
