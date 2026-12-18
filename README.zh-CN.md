<p align="center">
  <a href="public/favicon.svg"><img src="public/favicon.svg" alt="yResume" width="96" height="96" /></a>
</p>

<h1 align="center">yResume</h1>

<p align="center">
  <strong>本地优先的桌面简历编辑器，内置 MCP 服务。</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/License-MIT-2457D6?style=flat-square&labelColor=334155" /></a>
  &nbsp;
  <a href="https://github.com/ycub/yResume/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/ycub/yResume?style=flat-square&labelColor=334155" /></a>
  &nbsp;
  <a href="https://github.com/ycub/yResume/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/ycub/yResume/total?style=flat-square&label=Downloads&labelColor=334155" /></a>
  &nbsp;
  <img alt="Platform" src="https://img.shields.io/badge/Platform-Windows%20x64-2457D6?style=flat-square&logo=windows&labelColor=334155" />
  &nbsp;
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&labelColor=334155" />
  &nbsp;
  <img alt="Vue" src="https://img.shields.io/badge/Vue-3-42B883?style=flat-square&logo=vuedotjs&labelColor=334155" />
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

---

## 概述

yResume 是一款面向 Windows 的本地优先桌面简历编辑器，将结构化编辑、版式控制、A4 分页预览、PDF 与 PNG 导出以及内置 MCP 服务集成在同一应用中。

- **本地优先**：简历数据、照片与设置保存在本机。
- **结构化编辑**：内容编辑、版式调整与预览在同一工作区内完成。
- **一致导出**：预览与导出文件遵循一致的分页与版式。
- **AI 集成**：兼容 MCP 的客户端可在本机读取和更新简历数据。

## 功能特性

### 编辑与内容

- 支持基本信息、教育经历、工作经历、项目经历、专业技能、荣誉奖项及自定义区块
- 支持文本块、条目块与项目块，可调整区块顺序、显示状态与分栏位置
- 正文支持 Markdown 列表、强调与链接
- 支持照片上传、裁剪与移除
- 联系信息支持图标与链接形式
- 支持撤销、重做、还原与自动保存

### 版式与样式

- 支持单栏与双栏布局
- 区块标题支持下划线、色块、竖线、无装饰等样式，对齐、字体与加粗独立设置
- 头部布局支持文字对齐、照片位置以及联系信息排列设置
- 支持字号、行高、段落距、区块距、页边距与整体密度预设
- 支持强调色与编辑器悬停高亮颜色设置

### 预览与导出

- 支持 A4 连续预览与分页预览，可自动缩放或手动缩放
- 点击预览可定位到对应编辑项
- 支持导出文字可选、可搜索的 PDF
- 支持导出 PNG 图片
- 预览与导出文件保持分页一致
- 可从导出菜单直接打开导出文件或目录

### 简历管理

- 支持新建、重命名、复制与删除简历
- 支持导入简历 JSON 文件
- 支持搜索、排序与批量管理
- 内置面向常见求职场景的起始模板
- 支持将主简历作为唯一事实来源，并按岗位生成投递版本

### AI 与 MCP

- 内置仅监听本机的 MCP 服务
- 可在设置中启用、停用及配置 MCP 服务
- 兼容 MCP 的客户端可通过内置服务或本地 JSON 文件读取与更新简历数据
- 支持基于主简历生成投递版本，不覆盖主简历

### 桌面体验

- 支持简体中文与英文界面
- 设置侧栏集中管理语言、MCP 服务与存储目录
- 支持配置本地数据目录与导出目录
- 标题栏提供文件菜单、关于弹窗与窗口控制

## 截图

![yResume 编辑器](docs/screenshots/editor.png)

在同一工作区内完成内容编辑、版式调整与 A4 分页预览。

## 支持平台

| 平台            | 架构 | 安装包                |
| :-------------- | :--- | :-------------------- |
| Windows 10 / 11 | x64  | NSIS 安装包（`.exe`） |

## 安装

从 [Releases](https://github.com/ycub/yResume/releases/latest) 下载最新的 `yResume_<version>_x64-setup.exe` 并运行安装程序。

## 技术栈

| 层级   | 技术                                           |
| :----- | :--------------------------------------------- |
| 桌面端 | Tauri 2、Rust                                  |
| 前端   | Vue 3、Vite+、TypeScript、Tailwind CSS、ui-sdk |
| 导出   | dompdf.js、html-to-image                       |
| 测试   | Vitest、Vue Test Utils                         |

## 开发

环境要求：Node.js、Vite+ CLI（`vp`）、Rust 与 MSVC 构建工具。

```sh
# 安装依赖
vp install

# 前端开发
vp dev

# 桌面端开发
vp run desktop:dev

# 格式、Lint 与类型检查
vp check

# 单元测试
vp test run

# 桌面端打包
vp run desktop:build
```

## 许可证

本项目基于 [MIT 许可证](LICENSE) 开源。
