# Splatverse

**Infinite 3D World Explorer** - Generate and explore never-ending Gaussian splat worlds using the World Labs API.

---

## Features

### World Generation
- **Text-to-World**: Describe any environment and watch it come to life in 3D
- **Image-to-World**: Upload an image (PNG, JPG, WebP) and step inside it
- **Model Choice**: Fast generation (Mini ~30s, 150 credits) or high quality (Plus ~5min, 1500 credits)
- **Seed Control**: Set a specific seed for reproducible worlds or randomize

### Exploration Modes

**Walk Mode (Default)**
- First-person walking with ground collision
- Camera stays at eye level (~1.6m)
- Horizontal movement only when walking forward/back

**Fly Mode**
- Free-flight through your worlds
- Move in the direction you're looking
- Faster base speed for covering large areas
- No ground collision - fly through walls, under terrain

### Infinite Expansion
- **Portal System**: Discover portals at world edges that generate new chunks
- **Manual Expansion**: Click "Expand World" button when at boundaries
- **Theme Modes**:
  - Same Theme: Keep consistent visual style across chunks
  - Evolving Theme: Let the world naturally transition to new environments
- **Persistent Chunks**: All generated chunks are saved and reload when you return

### World Gallery
- **Save Worlds**: Automatically stored locally with thumbnails
- **Load & Continue**: Pick up any saved world from the gallery
- **Multi-Chunk Loading**: All chunks and portal connections are restored
- **Delete Worlds**: Remove worlds you no longer want
- **Persistent Storage**: SQLite database keeps your worlds safe

### Chunk Editor (Fully Integrated)
- **2D Top-Down Map**: Visualize your entire world layout on a grid
- **Add New Chunks**: Generate new areas with custom prompts and positions
- **Drag to Reposition**: Click and drag chunks to reorganize (snaps to grid)
- **Portal Connections**: Create one-way or bidirectional portals between chunks
- **Remove Connections**: Delete portal links you no longer want
- **Save Changes**: Persist all edits to the database
- **Full Sync**: Changes in the editor appear in the 3D explorer and vice versa

---

## Getting Started

### Prerequisites
- Node.js 18+
- World Labs API Key ([Get one here](https://platform.worldlabs.ai))

### Installation

```bash
# Clone the repository
git clone https://github.com/lalomorales22/splatverse.git
cd splatverse

# Install dependencies
npm install

# Start the app
npm start
```

### First Launch
1. Enter your World Labs API key when prompted
2. Create your first world with a text prompt or image
3. Click in the 3D view to lock your mouse for looking around
4. Explore! Use WASD to walk, mouse to look
5. Press `F` to toggle fly mode for aerial exploration
6. Press `P` to open the properties panel for settings

---

## Controls

### Movement
| Action | Key |
|--------|-----|
| Move Forward | `W` or `Arrow Up` |
| Move Backward | `S` or `Arrow Down` |
| Strafe Left | `A` or `Arrow Left` |
| Strafe Right | `D` or `Arrow Right` |
| Move Up | `Q` or `Space` |
| Move Down | `E` or `Ctrl` |
| Sprint (2x speed) | `Shift` |

### Camera & Interface
| Action | Key |
|--------|-----|
| Look Around | Mouse (when locked) |
| Lock/Unlock Mouse | Click in 3D view |
| Toggle Fly Mode | `F` |
| Properties Panel | `P` |
| New World | `N` |
| Open Gallery | `G` |
| Release Mouse / Close Panels | `Escape` |

### Chunk Editor
| Action | Input |
|--------|-------|
| Pan View | Click + Drag on empty space |
| Zoom | Mouse Wheel or +/- buttons |
| Select Chunk | Click on chunk |
| Move Chunk | Click + Drag chunk |
| Deselect | Click on empty space |

---

## Properties Panel

Access with `P` key:

- **Navigation**: Toggle between Walk and Fly modes
- **Theme Expansion**: Same Theme vs Evolving Theme for new chunks
- **Expansion Mode**: Portal System or Manual Button
- **Generation Model**: Mini (fast) or Plus (quality)
- **Seed**: Set specific seed or randomize
- **Current World Info**: Shows prompt and chunk count
- **Actions**: New World, Gallery, Chunk Editor buttons

---

## Chunk Editor Guide

### Opening the Editor
1. Press `P` to open Properties panel
2. Click "Chunk Editor" button
3. Select a world from the dropdown

### Adding a New Chunk
1. Click "Add New Chunk" button
2. Enter a prompt describing the new area
3. Choose generation model
4. Adjust position (auto-suggests next available spot)
5. Click "Generate Chunk" and wait for completion
6. The chunk is saved and will appear in the 3D explorer

### Creating Portal Connections
1. Need at least 2 chunks in the world
2. Click "Add Portal" button
3. Select source chunk (where portal is placed)
4. Select destination chunk (where it leads)
5. Choose direction (north/south/east/west)
6. Enable "bidirectional" for two-way travel
7. Click "Create Portal"

### Repositioning Chunks
- Click and drag any chunk on the 2D map
- Chunks snap to 10-unit grid
- Origin chunk (first one) shows as green border
- Selected chunk shows purple glow

### Saving Changes
- Click "Save Changes" to persist all edits
- Positions and portal connections are saved to database
- Changes reflect in the main 3D explorer when you reload the world

### Editor-Explorer Sync
- Chunks created in the **3D explorer** (via Expand or Portals) appear in the editor
- Chunks created in the **editor** appear in the 3D explorer when you load the world
- Portal connections work both ways

---

## Tech Stack

- **Desktop Runtime**: [Electron](https://electronjs.org/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **3D Rendering**: [Three.js](https://threejs.org/)
- **Gaussian Splats**: [Spark.js](https://sparkjs.dev/) (@sparkjsdev/spark)
- **Database**: SQLite via better-sqlite3
- **Storage**: electron-store for encrypted API key
- **API**: [World Labs Marble API](https://docs.worldlabs.ai/)

---

## API Credits

World generation uses World Labs credits:

| Model | Credits | Time | Best For |
|-------|---------|------|----------|
| Marble 0.1-mini | 150 | ~30-45s | Quick iterations, testing |
| Marble 0.1-plus | 1,500 | ~5min | Final quality, showcases |

Purchase credits at [platform.worldlabs.ai/billing](https://platform.worldlabs.ai/billing)

---

## Project Structure

```
splatverse/
├── electron/
│   ├── main.js              # Electron main process, IPC handlers
│   ├── preload.js           # Secure IPC bridge to renderer
│   └── services/
│       ├── worldlabs.js     # World Labs API wrapper
│       └── database.js      # SQLite for worlds & chunks
├── src/
│   ├── index.html           # Main 3D explorer
│   ├── editor.html          # Chunk editor interface
│   ├── styles/
│   │   └── main.css         # Design system & components
│   └── js/
│       ├── app.js           # Main app entry & state
│       ├── scene.js         # Three.js scene & Spark.js splats
│       ├── controls/
│       │   └── controls.js  # Walk & fly controls
│       ├── chunks/
│       │   └── ChunkManager.js  # Multi-chunk & portal logic
│       ├── ui/
│       │   └── ui.js        # Modals, toasts, progress
│       └── editor/
│           └── editor.js    # Chunk editor functionality
├── package.json
├── vite.config.js
└── world-labs-api.txt       # API reference
```

---

## Troubleshooting

### WASM Loading Error (Empty BufferSource)
If you see `WebAssembly.instantiate(): BufferSource argument is empty`:
```bash
# Stop the app, clear Vite cache, restart
rm -rf node_modules/.vite
npm start
```

### 431 Request Header Fields Too Large
The app automatically clears session data on startup to prevent this. If it persists, restart the app.

### API Key Not Saving
- Make sure you're running in Electron (`npm start`), not just Vite dev server
- Check that electron-store has write permissions

### World Generation Fails (422 Error)
- Verify your API key is valid at platform.worldlabs.ai
- Check you have sufficient credits
- Try a simpler prompt

### Chunks Not Loading in 3D View
- Make sure you saved changes in the Chunk Editor
- Reload the world from the Gallery to see new chunks
- Check the console for any database errors

### Fly Mode Not Working
- Click in the 3D view to lock the mouse first
- Press F to toggle fly mode
- Look around with mouse, use WASD + Q/E to move

---

## Roadmap

### Current Version
- [x] Text-to-world generation
- [x] Image-to-world generation
- [x] First-person walk controls
- [x] Fly mode controls
- [x] Portal-based world expansion
- [x] Manual boundary expansion
- [x] Local gallery with SQLite
- [x] Full chunk editor with generation
- [x] Drag-to-reposition chunks
- [x] Portal connection management
- [x] Editor-Explorer sync (chunks persist both ways)

### Future Plans
- [ ] Multiplayer exploration (WebSocket)
- [ ] Voice prompt input
- [ ] AI-powered theme evolution
- [ ] VR/WebXR support
- [ ] World export and sharing
- [ ] Procedural portal placement
- [ ] Chunk LOD (level of detail)
- [ ] Minimap in 3D view

---

## Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

## Acknowledgments

- [World Labs](https://worldlabs.ai/) for the world generation API
- [Spark.js](https://sparkjs.dev/) for Gaussian splat rendering
- [Three.js](https://threejs.org/) for 3D rendering
- [Electron](https://electronjs.org/) for the desktop runtime

---

**Explore infinite worlds. Create without limits.**
