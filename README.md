<p align="center">
  <a href="public/favicon.svg"><img src="public/favicon.svg" alt="yResume" width="96" height="96" /></a>
</p>

<h1 align="center">yResume</h1>

<p align="center">
  <strong>A local-first desktop resume editor with a built-in MCP server.</strong>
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
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

---

## Overview

yResume is a local-first desktop resume editor for Windows. It combines structured editing, layout controls, A4 paginated preview, PDF and PNG export, and a built-in MCP server in a single application.

- **Local-first** — Resume data, photos, and settings are stored on the local machine.
- **Structured editing** — Content editing, layout adjustment, and preview are handled in the same workspace.
- **Consistent export** — Preview and exported files follow the same pagination and layout.
- **AI integration** — MCP-compatible clients can read and update resume data on the local machine.

## Features

### Editing and Content

- Basic information, education, experience, projects, skills, honors, and custom sections
- Text, entry, and project blocks with section ordering, visibility, and column assignment
- Markdown body text with emphasis, links, and list items
- Photo upload, cropping, and removal
- Contact information with icons and link support
- Undo, redo, revert, and automatic saving

### Layout and Styling

- Single-column and two-column layouts
- Independent section heading style, alignment, font, and weight settings
- Header layout controls for text alignment, photo position, and contact information arrangement
- Font size, line height, paragraph spacing, section spacing, page margins, and density presets
- Accent color and editor highlight color settings

### Preview and Export

- Continuous and paginated A4 preview with automatic or manual zoom
- Click in the preview to locate the corresponding editor field
- PDF export with selectable and searchable text
- PNG export
- Consistent pagination between preview and exported files
- Direct access to exported files and folders from the export menu

### Resume Management

- Create, rename, duplicate, and delete resumes
- Import resume JSON files
- Search, sort, and batch manage resumes
- Starting templates for common job-search scenarios
- Master resume as the single source of truth, with tailored versions for specific roles

### AI and MCP

- Built-in MCP server bound to localhost only
- Enable, disable, and configure the MCP service from Settings
- Compatible AI clients can read and write resume data through the MCP server or local JSON files
- Workflows for creating tailored resume versions without overwriting the master resume

### Desktop Experience

- Simplified Chinese and English interface
- Settings drawer for language, MCP service, and storage locations
- Configurable local data and export folders
- Desktop title bar with File menu, About dialog, and window controls

## Screenshots

![yResume editor](docs/screenshots/editor.png)

Structured editing, layout controls, and A4 paginated preview in a single workspace.

## Supported Platforms

| Platform        | Architecture | Package                 |
| :-------------- | :----------- | :---------------------- |
| Windows 10 / 11 | x64          | NSIS installer (`.exe`) |

## Installation

Download the latest `yResume_<version>_x64-setup.exe` from [Releases](https://github.com/ycub/yResume/releases/latest) and run the installer.

## Tech Stack

| Layer    | Technology                                     |
| :------- | :--------------------------------------------- |
| Desktop  | Tauri 2, Rust                                  |
| Frontend | Vue 3, Vite+, TypeScript, Tailwind CSS, ui-sdk |
| Export   | dompdf.js, html-to-image                       |
| Testing  | Vitest, Vue Test Utils                         |

## Development

Prerequisites: Node.js, Vite+ CLI (`vp`), Rust, and the MSVC build tools.

```sh
# Install dependencies
vp install

# Frontend development
vp dev

# Desktop development
vp run desktop:dev

# Format, lint, and type check
vp check

# Unit tests
vp test run

# Desktop packaging
vp run desktop:build
```

## License

Released under the [MIT License](LICENSE).
