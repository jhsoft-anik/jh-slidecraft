# JH SlideCraft

**Editable decks, quietly made.** An offline-first AI presentation studio for Android by **JH Soft Corporation**.

JH SlideCraft turns a topic, a PDF, or a rough brief into a polished 16:9 PowerPoint deck made of real, editable shapes — built on your phone, with your own AI key.

> **Phase 1 — Foundations.** This repository contains the app shell, liquid-glass design system, English/Bengali interface localisation, encrypted BYOK settings, developer info sheet, and Capacitor Android project. Phase 2 added PDF import and deck outline. Phase 3 added PptxGenJS shape generation and export. Phase 4 adds CI/CD and release tooling.

---

## Stack

| Layer | Choice |
| --- | --- |
| UI | React 19, TypeScript 5.9, Vite 8 |
| Styling | Tailwind CSS 4 (CSS-first `@theme`), hand-built glass primitives |
| Icons | Lucide |
| Fonts | Manrope Variable, Instrument Serif, Noto Sans Bengali (bundled offline via Fontsource) |
| Native | Capacitor 8 (Android) |
| Storage | Capacitor Preferences + Android Keystore (AES-256-GCM) |
| Package manager | npm (the shared Android filesystem rejects symlinks, so `.npmrc` disables bin links and scripts call binaries by path) |

No runtime UI framework, no animation library, no i18n library, no analytics.

---

## Folder structure

```text
JH SlideCraft/
├── android/                         # Capacitor Android project (Gradle, manifest, resources)
│   └── app/src/main/
│       ├── java/com/jhsoft/slidecraft/
│       │   ├── MainActivity.java
│       │   └── SecureVaultPlugin.java
│       └── res/                     # icons, splash, themes
├── assets/                          # icon source art (SVG) and generated PNG masters
├── public/                          # favicon, noise texture, touch icon
├── scripts/
│   ├── generate-assets.mjs          # rasterises SVG art into icons and Android mipmaps
│   ├── build.mjs                    # type-check + Vite build
│   ├── vite-run.mjs                 # dev / preview launcher
│   └── android-dlopen.cjs           # stages native addons for Android shared storage
├── src/
│   ├── components/
│   │   ├── brand/                   # LogoMark, Wordmark, BrandLockup
│   │   ├── home/                    # Hero, DeckPreview, EngineCard, FeatureGrid
│   │   ├── layout/                  # AppHeader, AppFooter, LanguageToggle, AmbientBackdrop
│   │   ├── splash/                  # SplashScreen
│   │   ├── ui/                      # Button, IconButton, TextField, SelectField, Modal, Toast…
│   │   ├── ErrorBoundary.tsx
│   │   └── ...
│   ├── config/
│   │   ├── app.ts                   # brand, version, GitHub URLs
│   │   ├── languages.ts             # interface + deck language ids
│   │   └── providers.ts             # Gemini, OpenRouter, DeepSeek models and key patterns
│   ├── features/
│   │   ├── byok/                    # key lifecycle context, provider glyphs
│   │   ├── developer/               # developer info sheet
│   │   └── settings/                # settings context, AI / Language / About panels
│   ├── i18n/                        # typed EN + BN dictionaries, useI18n
│   ├── lib/                         # vault, HTTP, storage, haptics, clipboard, native chrome
│   ├── App.tsx
│   ├── index.css                    # Tailwind theme, glass layers, ambient light, motion
│   └── main.tsx
├── capacitor.config.ts
├── vite.config.ts
└── package.json
```

---

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # tsc -b && vite build
npm run preview
```

Add `?skipSplash=1` to the URL when you want to screenshot the Home screen without the splash.

### Android

```bash
npm run build
npm run cap:sync     # copy dist/ + plugins into android/
npm run android      # open the native project in Android Studio
```

The Gradle build needs an Android SDK; this repository was scaffolded in an environment without one, so the APK build is a Phase 4 concern. `npm run cap:add` has already been run.

On Android shared storage, Node cannot load native addons in place. `scripts/android-dlopen.cjs` copies each addon to an internal cache before loading it; the wrapper is a no-op on desktop platforms.

### Icons and splash

```bash
npm run assets   # SVG → web icons, Android mipmaps, adaptive icon, launch background
```

Run it again after `npm run cap:add` so the Android densities are written into the generated native project.

---

## Phase 1 features

- **Splash:** pure white, the wordmark rises from the bottom, the company line fades in, 1.8 s minimum, then the Home screen. Content waits for settings and keys to hydrate.
- **Liquid-glass shell:** `blur(22px)` floating layers, `rgba(255,255,255,0.72)` glass, 1 px specular borders, pearl/mint/iris ambient refractions on a white canvas, slate `#0F172A` type.
- **Home:** editorial hero, floating 16:9 deck preview with editable-shape and speaker-note chips, engine status card, feature grid, studio footer.
- **EN / বাংলা:** the whole interface switches instantly; the choice persists. Bengali typography gets its own font stack, line height and spacing rules.
- **Deck language:** English, Bengali, Bilingual (BN + EN), Arabic (RTL), or a custom language name.
- **BYOK settings:** Gemini, OpenRouter (free models), DeepSeek. Test, save, replace and remove keys; choose a curated model or type a custom model id; verified/unverified state.
- **Encryption:** AES-256-GCM. On Android the key lives in the Android Keystore through a small custom `SecureVault` plugin; in the browser preview, Web Crypto with an honest “preview build” label.
- **Developer sheet:** JH Soft Corporation, version, build channel, GitHub Releases and Issues, credits, privacy promise, copyable diagnostics.
- **Accessibility:** focus-trapped modals, Escape/backdrop close, keyboard tabs, 44 px targets, reduced-motion support, safe-area padding.

---

## What's new in 1.6.0

**3D Web Studio — React + Three.js decks from inside the app.** A new home
card opens a dedicated studio: fill in the course, title, presenters and
content (or let your BYOK AI design it), then preview the deck live in the
app and export it two ways — a single-file HTML for instant sharing, or a
full React + Vite project ZIP (procedural Three.js scenes, PWA shell,
`vercel.json`) ready to push to GitHub and deploy on Vercel. Scenes are
chosen per slide (`layers`, `orbit`, `field`, `wave`) with the blue/emerald
part accents from the academic web design skill; a built-in console logs
every build and export step. No AI key? The manual builder chunks your
pasted content into slides with the same exporters.

## What's new in 1.5.0

13 curated professional templates (Academic Pro, Boardroom Navy, Blueprint
Grid, Signal Lab, …) with Plus Jakarta Sans and IBM Plex Mono bundled, an
academic web design skill distilled from the AI Studio master instruction,
and projector-readability rules in the AI generation prompts. Auto theme
selection now draws from the curated set first.

## What's new in 1.4.0

A PowerPoint-grade editor pass, informed by a static REA study of the
PowerPoint Android app's structure (its ribbon/command-bar UI, presenter
view, and slide-sorter patterns — reimplemented here as original code):

- **Command palette ("Tell Me") in the editor** — search every editor action
  by name or keyword and run it from one place. Open it with the search
  button or **Ctrl/Cmd+K**; ↑/↓ and Enter work as expected.
- **Editor keyboard shortcuts** — Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z (or Ctrl+Y)
  redo, Ctrl/Cmd+S save, Ctrl/Cmd+D duplicate, Delete removes the selection,
  arrow keys nudge (Shift for bigger steps). Shortcuts never fire while you
  are typing in a field.
- **Presenter view** — during a slideshow, split the screen into the current
  slide, a next-slide preview, your speaker notes and an elapsed timer.
- **Slide sorter** — a grid overview of the whole deck (like PowerPoint's
  Slide Sorter) with tap-to-jump and up/down reorder buttons.

## Template library

54 presentation palettes ship inside the app, grouped into **Academic, Business,
Engineering, Medical, Pitch and Minimal**. Each template is a small data record:
six colours, a font and a preferred layout composition. The library is entirely
offline; nothing is fetched until you ask for it.

Open **Input → Theme** to browse the gallery, filter by category, and preview
every palette. **Sync more from GitHub** downloads an optional JSON pack on
demand, validates every entry, registers it in the live theme registry and
caches it in Capacitor Preferences, so synced templates survive restarts and
work offline. **Remove synced** clears the cache and returns to the 54 built-ins.

Template packs are plain JSON; the format and limits are documented in
[`templates/README.md`](templates/README.md). Point the build at another pack
with `VITE_TEMPLATE_PACK_URL` (see the same file).

---

## Security model

- API keys are encrypted **before** they touch Preferences/localStorage.
- Ciphertext is prefixed `ks1.` (Android Keystore) or `sw1.` (Web Crypto preview).
- Only metadata (`last4`, verified time, updated time) is stored in the clear.
- Keys are decrypted only when testing or making a provider request.
- No JH Soft server, no account, no telemetry. Requests go directly to the provider the user chose.

---

## Roadmap

| Phase | Scope |
| --- | --- |
| **1 — Foundations** | Shell, glass system, i18n, BYOK, developer sheet, Android scaffold |
| **2 — Intelligence** | PDF.js import, image tags, prompt pipeline, provider streaming, deck outline |
| **3 — Craft** | PptxGenJS shape generation, preview, editor, speaker notes, export/share |
| **4 — Ship** | Polish, signed release, GitHub Releases CI, store-ready APK ✅ (workflow configured; APK requires SDK) |

---

## Credits

Product and engineering: **JH Soft Corporation**.  
Typography: Manrope, Instrument Serif, Noto Sans Bengali.  
Icons: Lucide.  
Built with React, Capacitor, Vite and Tailwind CSS.

## CI / Release

This repository includes a GitHub Actions workflow (`.github/workflows/ci.yml`) that:

- Runs `npm ci --omit-dev`, `npm run typecheck`, and `npm run build` on every push/PR to `master`/`main`.
- Uploads the `dist/` artifact for web deployment.
- Documents that the APK build requires an Android SDK (Phase 4 concern; this environment was scaffolded without one).
- Configures `release-please` to create GitHub Releases on `main` pushes.

See `.github/workflows/ci.yml` for the full workflow definition.

## License

**Proprietary — All Rights Reserved.** Copyright © 2026 JH Soft Corporation.
The source code, themes, templates, assets and documentation may not be copied,
modified, redistributed or used to build a competing product without prior
written permission. See [`LICENSE`](LICENSE) for the full terms.

© 2026 JH Soft Corporation. All rights reserved.
