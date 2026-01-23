import { app, BrowserWindow, ipcMain, shell, session } from 'electron';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import Store from 'electron-store';
import DatabaseService from './services/database.js';
import WorldLabsService from './services/worldlabs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Services
let database = null;
let worldlabs = null;

// Encrypted store for API key
const store = new Store({
    encryptionKey: 'splatverse-secure-key-2024'
});

let mainWindow;
let editorWindow;

const isDev = process.env.NODE_ENV !== 'production' || !app.isPackaged;

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 700,
        backgroundColor: '#0a0a0f',
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 15, y: 15 },
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: join(__dirname, 'preload.js'),
            webgl: true,
            webSecurity: isDev ? false : true  // Allow data URLs in dev
        },
        show: false
    });

    // Enable hardware acceleration for WebGL
    app.commandLine.appendSwitch('enable-gpu-rasterization');
    app.commandLine.appendSwitch('enable-zero-copy');

    // Load the app
    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
        // DevTools can be opened manually with Cmd+Option+I (Mac) or Ctrl+Shift+I (Windows/Linux)
    } else {
        mainWindow.loadFile(join(__dirname, '../dist/index.html'));
    }

    // Show when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Forward renderer console logs to main process
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
        const levels = ['verbose', 'info', 'warning', 'error'];
        console.log(`[Renderer ${levels[level] || level}] ${message}`);
    });

    // Handle external links
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function createEditorWindow() {
    if (editorWindow) {
        editorWindow.focus();
        return;
    }

    editorWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#0a0a0f',
        parent: mainWindow,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: join(__dirname, 'preload.js')
        }
    });

    if (isDev) {
        editorWindow.loadURL('http://localhost:5173/editor.html');
    } else {
        editorWindow.loadFile(join(__dirname, '../dist/editor.html'));
    }

    editorWindow.on('closed', () => {
        editorWindow = null;
    });
}

// App lifecycle
app.whenReady().then(async () => {
    // Clear session storage to prevent 431 errors from Vite
    await session.defaultSession.clearStorageData({
        storages: ['cookies', 'localstorage', 'sessionstorage']
    });
    console.log('Session data cleared');

    // Initialize database
    database = new DatabaseService().init();
    console.log('Database initialized');

    createMainWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createMainWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// ============================================
// IPC Handlers
// ============================================

// API Key Management
ipcMain.handle('store:get-api-key', () => {
    return store.get('worldlabs-api-key', null);
});

ipcMain.handle('store:set-api-key', (_, apiKey) => {
    store.set('worldlabs-api-key', apiKey);
    return true;
});

ipcMain.handle('store:has-api-key', () => {
    return store.has('worldlabs-api-key');
});

// Settings
ipcMain.handle('store:get-settings', () => {
    return store.get('settings', {
        theme: 'same',
        defaultModel: 'Marble 0.1-mini',
        expandMode: 'portal'
    });
});

ipcMain.handle('store:set-settings', (_, settings) => {
    store.set('settings', settings);
    return true;
});

// Open editor window
ipcMain.handle('window:open-editor', () => {
    createEditorWindow();
    return true;
});

// ============================================
// Database IPC Handlers
// ============================================

ipcMain.handle('db:save-world', (_, worldData) => {
    return database.saveWorld(worldData);
});

ipcMain.handle('db:get-worlds', () => {
    return database.getAllWorlds();
});

ipcMain.handle('db:get-world', (_, id) => {
    return database.getWorld(id);
});

ipcMain.handle('db:delete-world', (_, id) => {
    return database.deleteWorld(id);
});

ipcMain.handle('db:update-world', (_, id, data) => {
    return database.updateWorld(id, data);
});

ipcMain.handle('db:save-chunk', (_, chunkData) => {
    return database.saveChunk(chunkData);
});

ipcMain.handle('db:get-chunks', (_, worldId) => {
    return database.getChunks(worldId);
});

ipcMain.handle('db:delete-chunk', (_, id) => {
    return database.deleteChunk(id);
});

ipcMain.handle('db:update-chunk', (_, id, data) => {
    return database.updateChunk(id, data);
});

// ============================================
// World Labs API IPC Handlers
// ============================================

ipcMain.handle('worldlabs:generate', async (_, params) => {
    const apiKey = store.get('worldlabs-api-key');
    if (!apiKey) throw new Error('API key not configured');

    worldlabs = new WorldLabsService(apiKey);
    return worldlabs.generateFromText(params);
});

ipcMain.handle('worldlabs:poll', async (_, operationId) => {
    const apiKey = store.get('worldlabs-api-key');
    if (!apiKey) throw new Error('API key not configured');

    worldlabs = new WorldLabsService(apiKey);
    return worldlabs.pollOperation(operationId);
});

ipcMain.handle('worldlabs:get-world', async (_, worldId) => {
    const apiKey = store.get('worldlabs-api-key');
    if (!apiKey) throw new Error('API key not configured');

    worldlabs = new WorldLabsService(apiKey);
    return worldlabs.getWorld(worldId);
});

ipcMain.handle('worldlabs:prepare-upload', async (_, fileInfo) => {
    const apiKey = store.get('worldlabs-api-key');
    if (!apiKey) throw new Error('API key not configured');

    worldlabs = new WorldLabsService(apiKey);
    return worldlabs.prepareUpload(fileInfo);
});

ipcMain.handle('worldlabs:upload-file', async (_, { uploadInfo, fileBuffer, contentType }) => {
    const apiKey = store.get('worldlabs-api-key');
    if (!apiKey) throw new Error('API key not configured');

    worldlabs = new WorldLabsService(apiKey);
    return worldlabs.uploadFile(uploadInfo, Buffer.from(fileBuffer), contentType);
});

ipcMain.handle('worldlabs:generate-from-media', async (_, params) => {
    const apiKey = store.get('worldlabs-api-key');
    if (!apiKey) throw new Error('API key not configured');

    worldlabs = new WorldLabsService(apiKey);
    return worldlabs.generateFromMediaAsset(params);
});
