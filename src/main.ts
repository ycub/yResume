import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './assets/css/tailwind.css'
import { clearAllTabs } from './composables/useResumeTabs'
import { applyAdaptiveWindowSize } from './lib/window-size'
import { applyStoredLocale, isDesktopRuntime } from './lib/storage'

// 单窗口：清掉上次残留的标签，但保留当前路由（刷新/深链不被弹回首页）
clearAllTabs()

function mountApp() {
  createApp(App).use(router).mount('#app')
}

if (isDesktopRuntime()) {
  void import('@tauri-apps/plugin-log').then(({ attachConsole }) => attachConsole()).catch(() => {})
}

void applyStoredLocale().finally(() => {
  void applyAdaptiveWindowSize()
    .catch(() => {})
    .finally(mountApp)
})
