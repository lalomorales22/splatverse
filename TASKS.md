# Splatverse Development Tasks

## Overview
Building an Electron desktop app for infinite 3D world exploration using the World Labs API.

---

## Phase 1: Foundation ✅
> Set up core project infrastructure and basic 3D scene

- [x] Set up Electron + Vite project structure
- [x] Create `package.json` with dependencies
- [x] Create `vite.config.js` for multi-page build
- [x] Implement Electron main process (`electron/main.js`)
- [x] Create IPC preload bridge (`electron/preload.js`)
- [x] Build Three.js + Spark.js scene renderer
- [x] Implement first-person walking controls (WASD + mouse)
- [x] Implement flying/orbit mode with toggle
- [x] Create basic UI shell with dark theme
- [ ] Test with sample Gaussian splat file

---

## Phase 2: World Generation 🔲
> Connect to World Labs API and generate worlds

- [ ] Create World Labs API service wrapper
- [ ] Implement API key storage (secure, encrypted)
- [ ] Build world generation from text prompt
- [ ] Build world generation from image upload
- [ ] Add model selection (Mini/Plus)
- [ ] Implement operation polling with progress UI
- [ ] Load generated Gaussian splat (.spz) into scene
- [ ] Load collider mesh (GLB) for physics
- [ ] Handle API errors gracefully

---

## Phase 3: Properties Panel 🔲
> User controls and settings

- [ ] Create collapsible sidebar component
- [ ] Add navigation mode toggle (Walk/Fly)
- [ ] Add theme continuation options
  - [ ] Same theme
  - [ ] Evolving theme
- [ ] Add seed controls for reproducibility
- [ ] Add model choice (Mini 150 / Plus 1500)
- [ ] Display current world info
- [ ] Add expansion mode selector

---

## Phase 4: World Expansion 🔲
> Infinite world through chunk generation

- [ ] Detect world boundaries (splat density check)
- [ ] Implement "Expand World" button
- [ ] Create Portal mesh (glowing ring visual)
- [ ] Portal collision detection trigger
- [ ] Generate new chunk when portal entered
- [ ] Position new chunk at boundary
- [ ] Seamless transition between chunks
- [ ] Track chunk relationships
- [ ] Loading animation for portal generation

---

## Phase 5: Gallery System 🔲
> Save and manage worlds locally

- [ ] Set up SQLite database with better-sqlite3
- [ ] Create database schema (worlds, chunks tables)
- [ ] Implement save world functionality
- [ ] Store thumbnails locally
- [ ] Build gallery view UI
- [ ] Load world from gallery
- [ ] Delete world from gallery
- [ ] World renaming
- [ ] Track chunk data in saves

---

## Phase 6: Chunk Editor 🔲
> Visual tool for managing world chunks

- [ ] Create separate editor page
- [ ] Build top-down 2D chunk visualization
- [ ] Implement drag-to-reposition chunks
- [ ] Add chunk selection and deletion
- [ ] Allow regenerating individual chunks
- [ ] Draw portal connections manually
- [ ] 3D mini-preview for selected chunk
- [ ] Save editor changes to database

---

## Phase 7: Polish & Release 🔲
> Final touches and distribution

- [ ] Premium UI design pass
  - [ ] Glassmorphism panels
  - [ ] Smooth animations
  - [ ] Portal glow effects
  - [ ] Loading states
- [ ] Comprehensive error handling
- [ ] Keyboard shortcuts help panel
- [ ] Settings persistence
- [ ] App icon and branding
- [ ] Build scripts for distribution
- [ ] Package for macOS/Windows/Linux
- [ ] Final README updates

---

## Phase 8: Last features
> Post v1.0 roadmap

- [ ] **WebSocket Multiplayer**
  - [ ] Server for world state sync
  - [ ] Player avatars
  - [ ] Real-time movement sync
  - [ ] Gallery as multiplayer rooms

- [ ] **World Sharing** export/import
- [ ] **Procedural Portal Placement**

---

## Legend
- ⏳ In Progress
- 🔲 Not Started
- ✅ Complete
