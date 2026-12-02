# yResume

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License MIT" /></a>
  <img src="https://img.shields.io/badge/version-0.1.0-green" alt="Version 0.1.0" />
  <img src="https://img.shields.io/badge/platform-Windows%20x64-0078D6" alt="Platform Windows x64" />
  <img src="https://img.shields.io/badge/Tauri-2-24C8DB" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Vue-3-42B883" alt="Vue 3" />
</p>

本地优先的简历制作工具：在同一个窗口里编辑内容、调版式、看 A4 分页预览，直接导出 PDF 或 PNG。

　　当前仓库只维护 Windows 桌面端；移动端和桌面以外平台的打包暂不考虑。浏览器开发预览仍然可用，但它只是前端调试入口，不是发布目标。

![yResume 编辑器](docs/screenshots/editor.png)

## 为什么是 yResume

- **数据只在本地**：简历、照片和配置都保存在本机，不上传任何服务器。
- **所见即所得**：A4 预览与 PDF 导出共用同一套分页切片，导出结果与预览一致。
- **轻量**：安装包不到 3 MB，基于系统 WebView，不需要额外的运行时。
- **按场景起步**：内置应届 / 社招 / 产品三套内容骨架，项目块按名称、角色、时间、技术栈填写。
- **可被 AI 读写**：内置 MCP 服务端，支持 Claude Code、Cursor 等 agent 直接读取和修改本地简历。

## 下载安装

从 [Releases](../../releases/latest) 下载最新的 `yResume_<版本>_x64-setup.exe`，双击安装。当前只提供 Windows x64 安装包，未配置代码签名，首次安装可能触发系统安全提示。

## 功能

- 简历编辑：基本信息、教育经历、专业技能、实习经历、项目经历等区块；支持区块排序、显示开关、照片裁剪与 Markdown 列表。
- 样式设置：单栏 / 双栏版式、区块标题样式、对齐、字体与加粗四项独立设置、页边距、悬停高亮颜色。
- A4 预览：连续预览与分页预览、自适应缩放与手动缩放、点击预览块定位到对应编辑项。
- 导出：PDF 与 PNG 长图；导出内容与屏幕分页共用同一组切片。
- 本地存储：桌面端数据保存在系统应用数据目录；浏览器开发模式使用仓库内的 `resumes/` 目录。

## 技术栈

- 前端：Vue、Vite+、TypeScript、Tailwind CSS、ui-sdk。
- 桌面：Tauri、Rust。
- 测试：Vitest、Vue Test Utils。

## 环境要求

　　安装 Node.js 与 Vite+ CLI（`vp`）后，用 `vp install` 安装依赖。前端统一从 `vp` 进入，日常不需要直接执行 pnpm 命令；Node.js 与包管理器版本以 `package.json` 的 `engines` / `devEngines` 为准。桌面开发还需要 Rust 与 MSVC 构建工具；仅运行前端预览不需要 Rust。

```sh
vp install
```

## 常用命令

```sh
# 浏览器开发预览
vp dev

# Tauri 桌面开发
vp run desktop:dev

# 格式、Lint、类型检查
vp check

# 单元测试
vp test run

# 前端生产构建
vp build

# 桌面端打包
vp run desktop:build
```

　　前端产物在 `dist/`，Tauri 打包时自动读取；该目录已忽略，不需要提交。

　　桌面安装包输出到 `src-tauri/target/release/bundle/nsis/`，文件名为 `yResume_<版本>_x64-setup.exe`。当前只配置了 NSIS，未启用代码签名。

## 目录结构

```text
src/
  components/editor/   编辑器界面：大纲、表单、工具栏、预览、样式面板
  components/resume/   简历文档渲染与纸张样式
  components/ui/       ui-sdk 组件的项目封装
  components/home/     首页简历卡片与弹窗
  composables/         编辑状态、撤销、自动保存、视口
  lib/                 数据模型、存储、导出、分页与工具函数
  pages/               首页与编辑页
src-tauri/              Rust 入口、Tauri 配置、权限、图标
tests/                 单元测试
resumes/               浏览器开发模式数据，不随仓库发布
```

## 数据存储

　　所有简历、照片与配置只保存在本机，应用不会上传任何内容到服务器。

　　桌面端首次启动会在系统应用数据目录下创建 `yResume`，配置文件与简历 JSON 都放在这里。配置文件记录当前数据目录，应用启动时会把该目录加入 Tauri 文件访问白名单。可在编辑页的“存储设置”中改到其它目录。

　　浏览器开发模式会把简历写到仓库内的 `resumes/`。该目录已在 `.gitignore` 中排除，真实简历不会被提交到 GitHub。

## 发布与更新

日常更新代码的顺序：

1. 拉取远端后先执行 `vp install`。
2. 修改代码，执行 `vp check` 与 `vp test run`。
3. 用 `vp run desktop:dev` 验证桌面端行为。
4. 确认本地检查通过后提交并推送。

发布新版本时：

1. 同步修改 `package.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 中的版本号。
2. 执行 `vp run desktop:build`。
3. 取 `src-tauri/target/release/bundle/nsis/` 下的新安装包发布。
4. 当前没有配置自动更新，用户需要手动下载并覆盖安装新版本。

更新依赖时用 `vp outdated` 查看可更新项，`vp update` 更新后用 `vp install` 锁定版本；用 `vp why <包名>` 确认某个依赖为什么存在。

## 已知边界

- 仅交付 Windows NSIS 安装包，未配置 macOS、Linux 或移动端打包。
- 安装包未签名，首次安装可能触发系统安全提示。
- PDF 的跨平台字体与分页仍需在目标环境实测。

## 许可证

本项目以 [MIT](LICENSE) 许可开源。
