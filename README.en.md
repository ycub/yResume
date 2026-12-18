<p align="center">
  <a href="public/favicon.svg"><img src="public/favicon.svg" alt="yResume" width="96" height="96" /></a>
</p>

<h1 align="center">yResume</h1>

<p align="center">
  <strong>A resume builder built with Tauri 2, with a built-in MCP Server.</strong>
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
  <a href="README.md">简体中文</a> · <strong>English</strong>
</p>

---

What is yResume
===============

**yResume** is a local-first desktop resume builder. Content, layout and pagination happen in one window: edit content on the left, adjust layout in the middle, check the A4 paginated preview on the right, then export to PDF or PNG.

- **yResume is** a single source of truth for one resume, stored only on your machine
- **yResume is** a WYSIWYG editor — the on-screen preview and the exported PDF share the same pagination slices
- **yResume is** an AI-readable tool with a built-in MCP server bound to localhost only
- **yResume supports** single- and two-column layouts, orthogonal style settings, and Markdown lists

---

Why yResume
===========

yResume is for people who keep revising their resume and tailoring it per role. It focuses on three things: data never leaves your machine, export matches the preview, and AI can rewrite content safely.

- **Local-only data** — resumes, photos and settings stay on your machine; nothing is uploaded
- **WYSIWYG** — the A4 preview and PDF export share the same pagination slices
- **Start from a scenario** — three built-in skeletons (new grad / experienced / product), with project blocks for name, role, dates and tech stack
- **AI-readable** — a built-in MCP server (localhost only); configure Claude Code, Cursor and similar tools to edit resumes through conversation, or read/write the local JSON directly
- **Lightweight** — about a 5 MB installer, using the system WebView with no extra runtime

---

Features
========

Editing and content
-------------------

- Basic info, education, skills, internships, projects and custom sections, with free add/remove
- Reorder sections, toggle visibility, and assign each section to the left or right column in two-column layouts
- Markdown lists in body text; the toolbar bolds, inserts links and list items
- Photo upload, cropping and removal; contact items support icons and link forms
- Undo / redo, revert to the state when opened, and debounced autosave

Layout and styling
------------------

- Single-column and two-column layouts
- Section heading decoration (underline / band / bar / plain), alignment, font and weight are independent
- Header layout split into orthogonal dimensions: text alignment, photo position, and single-row or two-column info
- Adjustable font size, line height, paragraph spacing, section spacing and page margins; density presets (compact / normal / airy)
- Accent color picker and editor hover highlight colors

Preview and export
------------------

- A4 continuous and paginated preview, fit-to-width or manual zoom (`Ctrl` + wheel, `+` / `-`)
- Click a block in the preview to jump to the matching field
- Export vector PDF (selectable, searchable text with an embedded font) and a PNG long image
- Export and on-screen pagination share the same slices; duplicate filenames get a numeric suffix, and you can open the file or folder right from the export menu

Master resume and tailored versions
-----------------------------------

- Mark the resume with all experience as the master resume — the single source of truth
- In any MCP-capable AI tool, ask it to read the master resume and create a tailored version for a role, without overwriting the master

Storage and settings
--------------------

- On desktop, data lives in the system app data directory and can be moved from settings, copying existing resumes
- Settings open as a right-side drawer with interface language, MCP server and storage folders
- The interface supports Chinese and English; switching applies immediately and is remembered

---

Screenshots
===========

Editor
------

Outline on the left, forms in the middle, A4 paginated preview on the right. Click the preview to jump to the matching field.

<p align="center">
  <img alt="yResume editor" src="docs/screenshots/editor.png" />
</p>

---

Supported platforms
===================

| OS          | Support              |
| ----------- | -------------------- |
| **Windows** | Windows 10 / 11, x64 |

Only a Windows x64 NSIS installer is provided. The installer is not code-signed, so the first install may trigger a system security warning.

Download the latest `yResume_<version>_x64-setup.exe` from [Releases](../../releases/latest) and double-click to install.

---

Tech stack
==========

| Layer    | Technology                                     |
| -------- | ---------------------------------------------- |
| Frontend | Vue 3, Vite+, TypeScript, Tailwind CSS, ui-sdk |
| Desktop  | Tauri 2, Rust                                  |
| Export   | dompdf.js (vector PDF), html-to-image (PNG)    |
| Testing  | Vitest, Vue Test Utils                         |

---

Getting started
===============

Prerequisites
-------------

Install Node.js and the Vite+ CLI (`vp`), then run `vp install`. The frontend goes through `vp`; you normally don't run pnpm directly. Node.js and package manager versions follow `engines` / `devEngines` in `package.json`. Desktop development also needs Rust and the MSVC build tools; running only the frontend preview does not.

```sh
vp install
```

Common commands
---------------

```sh
# Browser dev preview
vp dev

# Tauri desktop dev
vp run desktop:dev

# Format, lint, type check
vp check

# Unit tests
vp test run

# Frontend production build
vp build

# Desktop packaging
vp run desktop:build
```

The frontend build lands in `dist/`, which Tauri reads automatically; it is git-ignored. The desktop installer is written to `src-tauri/target/release/bundle/nsis/` as `yResume_<version>_x64-setup.exe`.

Project structure
-----------------

```text
src/
  components/editor/   Editor UI: outline, forms, toolbar, preview, style panel
  components/resume/   Resume document rendering and paper styles
  components/ui/       Project wrappers around ui-sdk components
  components/home/     Home resume cards and dialogs
  components/shell/    Custom title bar and menus
  components/settings/ Settings drawer and about
  composables/         Editor state, undo, autosave, viewport
  lib/                 Data model, storage, export, pagination, i18n and utilities
  i18n/                UI translations
  pages/               Home and editor pages
src-tauri/             Rust entry, Tauri config, capabilities, icons
tests/                 Unit tests
```

---

Data storage
============

All resumes, photos and settings stay on your machine; nothing is uploaded.

On desktop the data directory is set to `%APPDATA%\ycub\yResume` via `appDirectoriesOverride`, where the config file and resume JSON live. The config records the current data directory, which is added to the Tauri file scope on startup; you can move it to another folder from settings.

Browser dev mode writes resumes into `resumes/` in the repo, which is git-ignored so real resumes are never committed.

---

Release and updates
===================

To release a new version:

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
2. Push a `v*` tag; GitHub Actions builds the Windows installer and creates a Release.
3. Take the installer from `src-tauri/target/release/bundle/nsis/`, or download it from the Release.

There is no auto-update yet, so users download and install over the old version. Use `vp outdated` to see updates, `vp update` then `vp install` to pin versions.

---

Known limitations
=================

- Only a Windows NSIS installer is shipped; no macOS, Linux or mobile packaging
- The installer is not code-signed, so the first install may trigger a system security warning
- Cross-platform PDF fonts and pagination still need testing on target environments

---

License
=======

Released under the [MIT](LICENSE) license.
