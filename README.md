<p align="center">
  <a href="public/favicon.svg"><img src="public/favicon.svg" alt="yResume" width="96" height="96" /></a>
</p>

<h1 align="center">yResume</h1>

<p align="center">
  <strong>基于 Tauri 2 构建的简历制作工具，内置 MCP Server。</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/License-MIT-2457D6?style=flat-square&labelColor=334155" /></a>
  &nbsp;
  <a href="../../releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/ycub/yResume?style=flat-square&labelColor=334155" /></a>
  &nbsp;
  <a href="../../releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/ycub/yResume/total?style=flat-square&label=Downloads&labelColor=334155" /></a>
  &nbsp;
  <img alt="Platform" src="https://img.shields.io/badge/Platform-Windows%20x64-2457D6?style=flat-square&logo=windows&labelColor=334155" />
  &nbsp;
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&labelColor=334155" />
  &nbsp;
  <img alt="Vue" src="https://img.shields.io/badge/Vue-3-42B883?style=flat-square&logo=vuedotjs&labelColor=334155" />
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a>
</p>

---

什么是 yResume
==============

**yResume** 是一个本地优先的桌面简历工具。内容、版式和分页都在同一个窗口里完成：左边编辑内容，中间调版式，右边看 A4 分页预览，确认后直接导出 PDF 或 PNG。

- **yResume 是** 一份简历的单一事实来源，所有数据只保存在本机
- **yResume 是** 一个所见即所得的编辑器，屏幕预览与导出的 PDF 共用同一套分页切片
- **yResume 是** 一个可被 AI 读写的工具，内置仅监听本机的 MCP 服务端
- **yResume 支持** 单栏与双栏版式、正交的样式设置，以及 Markdown 列表正文

---

为什么用 yResume
================

yResume 面向需要反复修改、按岗位投递简历的人，重点解决三件事：数据不离开本机、导出与预览一致、内容可以被 AI 安全地改写。

- **数据只在本地** — 简历、照片与配置都保存在本机，不上传任何服务器
- **所见即所得** — A4 预览与 PDF 导出共用同一组分页切片，导出结果与预览一致
- **按场景起步** — 内置应届 / 社招 / 产品三套内容骨架，项目块按名称、角色、时间、技术栈填写
- **可被 AI 读写** — 内置 MCP 服务端（仅监听 127.0.0.1），Claude Code、Cursor 等工具配置后可直接对话操作简历，也可以直接读写本地 JSON
- **轻量** — 安装包约 5 MB，基于系统 WebView，不需要额外运行时

---

功能
====

编辑与内容
----------

- 基本信息、教育经历、专业技能、实习经历、项目经历等区块，支持自定义区块与任意增删
- 区块可排序、可显示或隐藏，双栏版式下可逐区块指定落在左栏还是右栏
- 正文支持 Markdown 列表，工具条可加粗、插入链接与列表项
- 照片上传、裁剪与移除；联系方式支持图标与链接形式
- 撤销 / 重做、一键还原到打开时的状态、防抖自动保存

版式与样式
----------

- 单栏 / 双栏两种版面结构
- 区块标题装饰（下划线 / 色块 / 竖线 / 无装饰）、对齐、字体、加粗互相独立
- 头部布局拆成正交维度：文字对齐、照片位置、信息单行或双列
- 字号、行高、段落距、区块距、页边距可调；整体密度提供紧凑 / 标准 / 宽松三档
- 强调色取色器与编辑器悬停高亮颜色

预览与导出
----------

- A4 连续预览与分页预览，自适应缩放或手动缩放（`Ctrl` + 滚轮 / `+` `-`）
- 点击预览中的区块定位到对应编辑项
- 导出矢量 PDF（文字可选中、可搜索，嵌入思源黑体）与 PNG 长图
- 导出内容与屏幕分页共用同一组切片；重名文件自动追加序号，可从导出菜单直接打开文件或目录

主简历与投递版本
----------------

- 用星标指定包含全部经历的主简历，作为唯一事实来源
- 在支持 MCP 的 AI 工具中直接对话，由 AI 读取主简历并按岗位新建投递版本，不覆盖主简历

存储与设置
----------

- 桌面端数据保存在系统应用数据目录，可在设置中改到其它目录，切换时复制已有简历
- 设置以右侧边栏呈现，包含界面语言、MCP 服务与存储目录
- 界面支持中文与 English 两种语言，切换后立即生效并记住选择

---

截图
====

编辑器
------

左栏大纲、中间表单、右侧 A4 分页预览，点击预览可定位到对应编辑项。

<p align="center">
  <img alt="yResume 编辑器" src="docs/screenshots/editor.png" />
</p>

---

支持平台
========

| 系统        | 支持情况             |
| ----------- | -------------------- |
| **Windows** | Windows 10 / 11，x64 |

当前仅提供 Windows x64 的 NSIS 安装包。安装包未配置代码签名，首次安装可能触发系统安全提示。

从 [Releases](../../releases/latest) 下载最新的 `yResume_<版本>_x64-setup.exe`，双击安装。

---

技术栈
======

| 层   | 技术                                           |
| ---- | ---------------------------------------------- |
| 前端 | Vue 3、Vite+、TypeScript、Tailwind CSS、ui-sdk |
| 桌面 | Tauri 2、Rust                                  |
| 导出 | dompdf.js（矢量 PDF）、html-to-image（PNG）    |
| 测试 | Vitest、Vue Test Utils                         |

---

开始使用
========

环境要求
--------

安装 Node.js 与 Vite+ CLI（`vp`）后，用 `vp install` 安装依赖。前端统一从 `vp` 进入，日常不需要直接执行 pnpm 命令；Node.js 与包管理器版本以 `package.json` 的 `engines` / `devEngines` 为准。桌面开发还需要 Rust 与 MSVC 构建工具；仅运行前端预览不需要 Rust。

```sh
vp install
```

常用命令
--------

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

前端产物在 `dist/`，Tauri 打包时自动读取；该目录已忽略，不需要提交。桌面安装包输出到 `src-tauri/target/release/bundle/nsis/`，文件名为 `yResume_<版本>_x64-setup.exe`。

目录结构
--------

```text
src/
  components/editor/   编辑器界面：大纲、表单、工具栏、预览、样式面板
  components/resume/   简历文档渲染与纸张样式
  components/ui/       ui-sdk 组件的项目封装
  components/home/     首页简历卡片与弹窗
  components/shell/    自绘标题栏与菜单
  components/settings/ 设置侧边栏与关于
  composables/         编辑状态、撤销、自动保存、视口
  lib/                 数据模型、存储、导出、分页、国际化与工具函数
  i18n/                界面翻译
  pages/               首页与编辑页
src-tauri/             Rust 入口、Tauri 配置、权限、图标
tests/                 单元测试
```

---

数据存储
========

所有简历、照片与配置只保存在本机，应用不会上传任何内容到服务器。

桌面端数据目录由 `appDirectoriesOverride` 指定为 `%APPDATA%\ycub\yResume`，配置文件与简历 JSON 都放在这里。配置文件记录当前数据目录，应用启动时会把该目录加入 Tauri 文件访问白名单；可在设置中改到其它目录。

浏览器开发模式会把简历写到仓库内的 `resumes/`，该目录已在 `.gitignore` 中排除，真实简历不会被提交到 GitHub。

---

发布与更新
==========

发布新版本时：

1. 同步修改 `package.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 中的版本号。
2. 推送 `v*` 标签，GitHub Actions 会构建 Windows 安装包并创建 Release。
3. 取 `src-tauri/target/release/bundle/nsis/` 下的新安装包，或直接从 Release 下载。

当前没有配置自动更新，用户需要手动下载并覆盖安装新版本。更新依赖时用 `vp outdated` 查看可更新项，`vp update` 更新后用 `vp install` 锁定版本。

---

已知边界
========

- 仅交付 Windows NSIS 安装包，未配置 macOS、Linux 或移动端打包
- 安装包未签名，首次安装可能触发系统安全提示
- PDF 的跨平台字体与分页仍需在目标环境实测

---

许可证
======

本项目以 [MIT](LICENSE) 许可开源。
