const { contextBridge, ipcRenderer } = require('electron');

// Expose safe APIs to renderer process
contextBridge.exposeInMainWorld('splatverse', {
    // API Key
    getApiKey: () => ipcRenderer.invoke('store:get-api-key'),
    setApiKey: (key) => ipcRenderer.invoke('store:set-api-key', key),
    hasApiKey: () => ipcRenderer.invoke('store:has-api-key'),

    // Settings
    getSettings: () => ipcRenderer.invoke('store:get-settings'),
    setSettings: (settings) => ipcRenderer.invoke('store:set-settings', settings),

    // Windows
    openEditor: () => ipcRenderer.invoke('window:open-editor'),

    // World Labs API
    generateWorld: (params) => ipcRenderer.invoke('worldlabs:generate', params),
    pollOperation: (operationId) => ipcRenderer.invoke('worldlabs:poll', operationId),
    getWorldById: (worldId) => ipcRenderer.invoke('worldlabs:get-world', worldId),
    prepareUpload: (fileInfo) => ipcRenderer.invoke('worldlabs:prepare-upload', fileInfo),
    uploadFile: (uploadInfo, fileBuffer, contentType) => ipcRenderer.invoke('worldlabs:upload-file', { uploadInfo, fileBuffer, contentType }),
    generateFromMedia: (params) => ipcRenderer.invoke('worldlabs:generate-from-media', params),

    // Gallery Database
    saveWorld: (worldData) => ipcRenderer.invoke('db:save-world', worldData),
    getWorlds: () => ipcRenderer.invoke('db:get-worlds'),
    getWorld: (id) => ipcRenderer.invoke('db:get-world', id),
    deleteWorld: (id) => ipcRenderer.invoke('db:delete-world', id),
    updateWorld: (id, data) => ipcRenderer.invoke('db:update-world', id, data),

    // Chunks
    saveChunk: (chunkData) => ipcRenderer.invoke('db:save-chunk', chunkData),
    getChunks: (worldId) => ipcRenderer.invoke('db:get-chunks', worldId),
    deleteChunk: (id) => ipcRenderer.invoke('db:delete-chunk', id),
    updateChunk: (id, data) => ipcRenderer.invoke('db:update-chunk', id, data)
});

// Platform info
contextBridge.exposeInMainWorld('platform', {
    isMac: process.platform === 'darwin',
    isWindows: process.platform === 'win32',
    isLinux: process.platform === 'linux'
});
