/**
 * Splatverse - Main Application Entry
 * Initializes the 3D scene, controls, and UI
 */

console.log('📦 app.js loading...');

import { initScene, loadSplatWorld, getScene, getCamera, getRenderer, isAtBoundary } from './scene.js';
import { initFirstPersonControls, initOrbitControls, switchControlMode, getCurrentMode, onUpdate } from './controls/controls.js';
import { ChunkManager } from './chunks/ChunkManager.js';
import { initUI, showModal, hideModal, showProgress, hideProgress, updateProgress, showToast } from './ui/ui.js';

console.log('📦 app.js imports complete');

// App State
const state = {
    apiKey: null,
    settings: null,
    currentWorld: null,
    chunkManager: null,
    isGenerating: false,
    selectedImage: null,
    currentPortal: null,      // Portal player is near
    atBoundary: false,        // Player is at world boundary
    boundaryDirection: null   // Direction of boundary
};

// Initialize App
async function init() {
    console.log('🌌 Splatverse initializing...');

    // Check if running in Electron with splatverse API
    if (!window.splatverse) {
        console.error('Splatverse API not available. Make sure the app is running in Electron.');
        showToast('Error: App must run in Electron', 'error', 10000);
        return;
    }

    try {
        // Check for API key
        const hasKey = await window.splatverse.hasApiKey();
        console.log('Has API key:', hasKey);

        if (!hasKey) {
            showModal('api-key-modal');
            setupApiKeyModal();
            return;
        }

        // Load API key and settings
        state.apiKey = await window.splatverse.getApiKey();
        state.settings = await window.splatverse.getSettings();

        // Initialize core systems
        await initCore();
    } catch (error) {
        console.error('Initialization failed:', error);
        showToast('Initialization failed: ' + error.message, 'error', 5000);
    }
}

async function initCore() {
    // Initialize Three.js scene (async to allow Spark.js WASM init)
    const container = document.getElementById('canvas-container');
    await initScene(container);

    // Initialize controls
    initFirstPersonControls();
    initOrbitControls();

    // Initialize chunk manager
    state.chunkManager = new ChunkManager();

    // Initialize UI
    initUI(state);

    // Restore saved settings to UI
    restoreSettings();

    // Setup event listeners
    setupEventListeners();

    // Register position update callback for portal/boundary checking
    onUpdate(handlePositionUpdate);

    // Load demo or show new world modal
    showModal('new-world-modal');

    console.log('✨ Splatverse ready!');
}

/**
 * Handle position updates from controls - check portals and boundaries
 */
function handlePositionUpdate(position, delta) {
    if (!state.currentWorld || state.isGenerating) return;

    // Check portal proximity
    const nearPortal = state.chunkManager?.checkPortalProximity(position, 2.5);

    if (nearPortal && !state.currentPortal) {
        // Player just entered portal proximity
        state.currentPortal = nearPortal;

        // If portal leads to unexplored area, show prompt
        if (!nearPortal.toChunk) {
            showPortalPrompt(nearPortal);
        }
    } else if (!nearPortal && state.currentPortal) {
        // Player left portal proximity
        state.currentPortal = null;
    }

    // Check world boundary (only if no active portals nearby)
    if (!nearPortal) {
        const boundaryInfo = checkBoundary(position);

        if (boundaryInfo.atBoundary && !state.atBoundary) {
            state.atBoundary = true;
            state.boundaryDirection = boundaryInfo.direction;
            showBoundaryPrompt(boundaryInfo.direction);
        } else if (!boundaryInfo.atBoundary) {
            state.atBoundary = false;
            state.boundaryDirection = null;
        }
    }

    // Update active chunk tracking
    state.chunkManager?.updateActiveChunk(position);
}

/**
 * Check if position is at world boundary and determine direction
 */
function checkBoundary(position) {
    const boundaryDistance = 22; // Distance from center to trigger boundary
    const x = position.x;
    const z = position.z;

    // Get current chunk position for relative check
    const activeChunk = state.chunkManager?.getChunk(state.chunkManager.activeChunkId);
    const chunkPos = activeChunk?.position || { x: 0, z: 0 };

    const relX = x - chunkPos.x;
    const relZ = z - chunkPos.z;

    // Determine which boundary edge we're at
    if (relZ < -boundaryDistance) {
        return { atBoundary: true, direction: 'north' };
    } else if (relZ > boundaryDistance) {
        return { atBoundary: true, direction: 'south' };
    } else if (relX > boundaryDistance) {
        return { atBoundary: true, direction: 'east' };
    } else if (relX < -boundaryDistance) {
        return { atBoundary: true, direction: 'west' };
    }

    return { atBoundary: false, direction: null };
}

/**
 * Show portal prompt modal
 */
function showPortalPrompt(portal) {
    // Release pointer lock so user can interact with modal
    document.exitPointerLock?.();

    // Pre-fill with continuation of current theme if checkbox is checked
    const promptInput = document.getElementById('portal-prompt');
    if (promptInput && state.currentWorld?.prompt) {
        promptInput.placeholder = `Continuing from: ${state.currentWorld.prompt.substring(0, 50)}...`;
    }

    showModal('portal-modal');
}

/**
 * Show boundary expansion prompt
 */
function showBoundaryPrompt(direction) {
    // For now, we'll show a toast or the portal modal
    // User can also use the Expand button
    const directionNames = {
        north: 'ahead',
        south: 'behind you',
        east: 'to the right',
        west: 'to the left'
    };

    console.log(`📍 Reached world boundary ${directionNames[direction]}`);

    // Show expand button more prominently
    const expandBtn = document.getElementById('expand-btn');
    if (expandBtn) {
        expandBtn.classList.add('pulse');
        setTimeout(() => expandBtn.classList.remove('pulse'), 2000);
    }
}

function setupEventListeners() {
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyDown);

    // New world button
    document.getElementById('btn-new-world')?.addEventListener('click', () => {
        showModal('new-world-modal');
    });

    // Gallery button
    document.getElementById('btn-gallery')?.addEventListener('click', () => {
        loadGallery();
        showModal('gallery-modal');
    });

    // Editor button
    document.getElementById('btn-editor')?.addEventListener('click', () => {
        window.splatverse?.openEditor();
    });

    // Close panel button
    document.getElementById('close-properties')?.addEventListener('click', () => {
        document.getElementById('properties-panel')?.classList.add('hidden');
    });

    // Toggle buttons for navigation mode
    document.querySelectorAll('.toggle-btn[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
            const mode = btn.dataset.mode;
            switchControlMode(mode);
            updateModeUI(mode);
        });
    });

    // Settings persistence - theme mode
    document.querySelectorAll('input[name="theme-mode"]').forEach(input => {
        input.addEventListener('change', () => {
            saveSettings({ themeMode: input.value });
        });
    });

    // Settings persistence - expansion mode
    document.querySelectorAll('input[name="expand-mode"]').forEach(input => {
        input.addEventListener('change', () => {
            saveSettings({ expandMode: input.value });
        });
    });

    // Settings persistence - model selection
    document.getElementById('model-select')?.addEventListener('change', (e) => {
        saveSettings({ defaultModel: e.target.value });
    });

    // Modal close buttons
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) hideModal(modal.id);
        });
    });

    // Modal backdrop clicks
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', () => {
            const modal = backdrop.closest('.modal');
            // Don't close API key modal by clicking backdrop
            if (modal && modal.id !== 'api-key-modal') {
                hideModal(modal.id);
            }
        });
    });

    // Create world button
    document.getElementById('create-world-btn')?.addEventListener('click', handleCreateWorld);

    // Image upload
    setupImageUpload();

    // Expand button
    document.getElementById('expand-btn')?.addEventListener('click', handleExpandWorld);

    // Randomize seed
    document.getElementById('randomize-seed')?.addEventListener('click', () => {
        const input = document.getElementById('seed-input');
        if (input) input.value = Math.floor(Math.random() * 1000000);
    });

    // Portal modal - Enter Portal button
    document.getElementById('enter-portal-btn')?.addEventListener('click', handleEnterPortal);
}

function handleKeyDown(e) {
    // Ignore if typing in input
    if (e.target.matches('input, textarea')) return;

    switch (e.key.toLowerCase()) {
        case 'p':
            togglePropertiesPanel();
            break;
        case 'f':
            toggleFlyMode();
            break;
        case 'n':
            showModal('new-world-modal');
            break;
        case 'g':
            loadGallery();
            showModal('gallery-modal');
            break;
        case 'escape':
            // Release pointer lock and close panels
            document.exitPointerLock?.();
            document.getElementById('properties-panel')?.classList.add('hidden');
            break;
    }
}

function togglePropertiesPanel() {
    const panel = document.getElementById('properties-panel');
    panel?.classList.toggle('hidden');
}

function toggleFlyMode() {
    const currentMode = getCurrentMode();
    const newMode = currentMode === 'walk' ? 'fly' : 'walk';
    switchControlMode(newMode);
    updateModeUI(newMode);
}

function updateModeUI(mode) {
    const indicator = document.getElementById('mode-indicator');
    const icon = indicator?.querySelector('.mode-icon');
    const text = indicator?.querySelector('.mode-text');

    if (mode === 'fly') {
        icon.textContent = '🚀';
        text.textContent = 'Fly Mode';
        indicator?.classList.add('fly-mode');
    } else {
        icon.textContent = '🚶';
        text.textContent = 'Walk Mode';
        indicator?.classList.remove('fly-mode');
    }

    // Update toggle buttons
    document.querySelectorAll('.toggle-btn[data-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
}

function setupApiKeyModal() {
    const saveBtn = document.getElementById('save-api-key');
    const closeBtn = document.getElementById('close-api-key-modal');
    const input = document.getElementById('api-key-input');

    if (!saveBtn) {
        console.error('Save API key button not found!');
        return;
    }

    saveBtn.addEventListener('click', async () => {
        console.log('Save API key button clicked');
        const key = input?.value.trim();
        if (!key) {
            console.warn('No API key entered');
            showToast('Please enter your API key', 'warning');
            return;
        }

        try {
            if (!window.splatverse) {
                throw new Error('Splatverse API not available. Is the app running in Electron?');
            }
            await window.splatverse.setApiKey(key);
            state.apiKey = key;
            hideModal('api-key-modal');
            await initCore();
        } catch (error) {
            console.error('Failed to save API key:', error);
            showToast('Failed to save API key: ' + error.message, 'error', 5000);
        }
    });

    // Close button - skip API key entry and try to continue
    closeBtn?.addEventListener('click', async () => {
        console.log('Close API key modal clicked');
        hideModal('api-key-modal');

        // Try to load existing key and continue
        try {
            const existingKey = await window.splatverse?.getApiKey();
            if (existingKey) {
                state.apiKey = existingKey;
                await initCore();
            } else {
                showToast('No API key found. You need an API key to generate worlds.', 'warning', 5000);
            }
        } catch (error) {
            console.error('Failed to continue without API key:', error);
        }
    });

    // Allow Enter key to submit
    input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveBtn.click();
    });
}

function setupImageUpload() {
    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('image-upload');
    const preview = document.getElementById('upload-preview');
    const previewImage = document.getElementById('preview-image');
    const removeBtn = document.getElementById('remove-upload');

    if (!uploadZone || !fileInput) return;

    // Click to upload
    uploadZone.addEventListener('click', () => fileInput.click());

    // Drag and drop
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('drag-over');
    });

    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('drag-over');
    });

    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            handleImageFile(file);
        }
    });

    // File input change
    fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (file) handleImageFile(file);
    });

    // Remove button
    removeBtn?.addEventListener('click', () => {
        fileInput.value = '';
        preview?.classList.add('hidden');
        uploadZone?.classList.remove('hidden');
        state.selectedImage = null;
    });

    function handleImageFile(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            previewImage.src = e.target.result;
            preview?.classList.remove('hidden');
            uploadZone?.classList.add('hidden');
            state.selectedImage = {
                file,
                dataUrl: e.target.result
            };
        };
        reader.readAsDataURL(file);
    }
}

async function handleCreateWorld() {
    if (state.isGenerating) return;

    const prompt = document.getElementById('world-prompt')?.value.trim();
    const name = document.getElementById('world-name')?.value.trim() || 'Untitled World';
    const model = document.getElementById('model-select')?.value || 'Marble 0.1-mini';
    const seedInput = document.getElementById('seed-input');
    const seed = seedInput?.value ? parseInt(seedInput.value) : null;

    if (!prompt && !state.selectedImage) {
        showToast('Please enter a prompt or upload an image', 'warning');
        return;
    }

    state.isGenerating = true;
    hideModal('new-world-modal');
    showProgress('Generating world...');

    try {
        // Call API through Electron IPC
        let operationData;

        if (state.selectedImage) {
            // Image upload flow
            updateProgress('Preparing upload...', 5);
            operationData = await generateFromImage(state.selectedImage.file, prompt, name, model, seed);
        } else {
            operationData = await generateFromText(prompt, name, model, seed);
        }

        // Poll for completion
        const world = await pollGeneration(operationData.operation_id);

        // Load the world
        await loadWorld(world, name, prompt);

        hideProgress();
        state.isGenerating = false;

    } catch (error) {
        console.error('Generation failed:', error);
        hideProgress();
        state.isGenerating = false;
        showToast('Failed to generate world: ' + error.message, 'error', 5000);
    }
}

async function generateFromText(prompt, name, model, seed) {
    // Build request body, only include seed if it has a value
    const requestBody = {
        display_name: name,
        model,
        world_prompt: {
            type: 'text',
            text_prompt: prompt
        }
    };

    // Only add seed if it's a valid number
    if (seed !== null && seed !== undefined) {
        requestBody.seed = seed;
    }

    const response = await fetch('https://api.worldlabs.ai/marble/v1/worlds:generate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'WLT-Api-Key': state.apiKey
        },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        console.error('World Labs API error:', response.status, error);
        throw new Error(error.message || error.detail || JSON.stringify(error) || 'API request failed');
    }

    return response.json();
}

async function generateFromImage(file, textPrompt, name, model, seed) {
    // Step 1: Prepare upload
    updateProgress('Preparing upload...', 10);
    const extension = file.name.split('.').pop().toLowerCase();

    const prepareResponse = await fetch('https://api.worldlabs.ai/marble/v1/media-assets:prepare_upload', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'WLT-Api-Key': state.apiKey
        },
        body: JSON.stringify({
            file_name: file.name,
            kind: 'image',
            extension: extension
        })
    });

    if (!prepareResponse.ok) {
        const error = await prepareResponse.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to prepare upload');
    }

    const prepareData = await prepareResponse.json();
    console.log('Prepare upload response:', JSON.stringify(prepareData, null, 2));
    const { media_asset, upload_info } = prepareData;

    // API returns media_asset_id, not id
    const mediaAssetId = media_asset?.media_asset_id || media_asset?.id;
    if (!mediaAssetId) {
        throw new Error('Failed to get media asset ID from upload preparation');
    }

    // Step 2: Upload file to signed URL
    updateProgress('Uploading image...', 20);
    const arrayBuffer = await file.arrayBuffer();

    // Determine content type from extension
    const contentType = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp'
    }[extension] || 'image/jpeg';

    const uploadResponse = await fetch(upload_info.upload_url, {
        method: upload_info.upload_method || 'PUT',
        headers: {
            'Content-Type': contentType,
            ...upload_info.required_headers
        },
        body: arrayBuffer
    });

    if (!uploadResponse.ok) {
        throw new Error('Failed to upload image');
    }

    // Step 3: Generate world from uploaded image
    updateProgress('Starting generation...', 30);
    const worldPrompt = {
        type: 'image',
        image_prompt: {
            source: 'media_asset',
            media_asset_id: mediaAssetId
        }
    };

    // Add text prompt if provided (optional enhancement description)
    if (textPrompt) {
        worldPrompt.text_prompt = textPrompt;
    }

    // Build request body, only include seed if it has a value
    const generateBody = {
        display_name: name,
        model,
        world_prompt: worldPrompt
    };

    if (seed !== null && seed !== undefined) {
        generateBody.seed = seed;
    }

    console.log('Sending to World Labs API:', JSON.stringify(generateBody, null, 2));

    const generateResponse = await fetch('https://api.worldlabs.ai/marble/v1/worlds:generate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'WLT-Api-Key': state.apiKey
        },
        body: JSON.stringify(generateBody)
    });

    if (!generateResponse.ok) {
        const error = await generateResponse.json().catch(() => ({}));
        console.error('World Labs API error:', generateResponse.status, JSON.stringify(error, null, 2));
        // Handle detail array format from API validation errors
        let errorMsg = 'Failed to start generation';
        if (error.detail && Array.isArray(error.detail)) {
            errorMsg = error.detail.map(d => d.msg || d.message || JSON.stringify(d)).join(', ');
        } else if (error.message) {
            errorMsg = error.message;
        }
        throw new Error(errorMsg);
    }

    return generateResponse.json();
}

async function pollGeneration(operationId) {
    const maxAttempts = 120;
    const pollInterval = 5000;

    for (let i = 0; i < maxAttempts; i++) {
        const response = await fetch(`https://api.worldlabs.ai/marble/v1/operations/${operationId}`, {
            headers: { 'WLT-Api-Key': state.apiKey }
        });

        const data = await response.json();
        const status = data.metadata?.progress?.status || 'PENDING';
        const description = data.metadata?.progress?.description || 'Processing...';

        updateProgress(description, (i / maxAttempts) * 100);

        if (data.done) {
            if (data.error) {
                throw new Error(data.error.message || 'Generation failed');
            }
            return data.response;
        }

        await new Promise(r => setTimeout(r, pollInterval));
    }

    throw new Error('Generation timed out');
}

async function loadWorld(worldData, name, prompt) {
    console.log('Loading world:', worldData);

    // Get splat URL (prefer 500k for balance of quality/performance)
    const splatUrl = worldData.assets?.splats?.spz_urls?.['500k']
        || worldData.assets?.splats?.spz_urls?.full_res;

    if (!splatUrl) {
        throw new Error('No splat data in response');
    }

    // Clear existing chunks
    state.chunkManager.clear();

    // Load into scene via chunk manager (this sets up the origin chunk)
    const chunkId = crypto.randomUUID();
    await state.chunkManager.addChunk({
        id: chunkId,
        worldLabsId: worldData.id,
        splatUrl,
        colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
        position: { x: 0, y: 0, z: 0 },
        prompt,
        connections: []
    });

    // Update state
    state.currentWorld = {
        id: worldData.id,
        name,
        prompt,
        splatUrl,
        colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
        thumbnailUrl: worldData.assets?.thumbnail_url
    };

    // Save world to database
    await saveWorldToGallery(state.currentWorld);

    // Save origin chunk to database
    try {
        await window.splatverse?.saveChunk({
            id: chunkId,
            worldId: worldData.id,
            worldLabsId: worldData.id,
            splatUrl,
            colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
            position: { x: 0, y: 0, z: 0 },
            prompt,
            connections: [],
            thumbnailUrl: worldData.assets?.thumbnail_url
        });
        console.log('Origin chunk saved to database');
    } catch (e) {
        console.warn('Could not save origin chunk:', e);
    }

    // Update UI
    document.getElementById('info-prompt').textContent = prompt || worldData.assets?.caption || '-';
    document.getElementById('info-chunks').textContent = '1';

    // Show expand button
    document.getElementById('expand-btn')?.classList.remove('hidden');

    // Reset camera to origin
    const camera = getCamera();
    if (camera) {
        camera.position.set(0, 1.6, 0);
        camera.lookAt(0, 1.6, -5);
    }

    showToast('World generated successfully!', 'success');
}

async function saveWorldToGallery(world) {
    try {
        await window.splatverse?.saveWorld({
            id: world.id,
            name: world.name,
            prompt: world.prompt,
            thumbnailPath: world.thumbnailUrl,
            worldData: world
        });
        console.log('World saved to gallery');
    } catch (e) {
        console.warn('Failed to save world:', e);
    }
}

/**
 * Save settings to persistent storage
 */
async function saveSettings(updates) {
    const currentSettings = state.settings || {};
    const newSettings = { ...currentSettings, ...updates };
    state.settings = newSettings;

    try {
        await window.splatverse?.setSettings(newSettings);
    } catch (e) {
        console.warn('Failed to save settings:', e);
    }
}

/**
 * Restore UI state from saved settings
 */
function restoreSettings() {
    if (!state.settings) return;

    // Restore theme mode
    if (state.settings.themeMode) {
        const themeInput = document.querySelector(`input[name="theme-mode"][value="${state.settings.themeMode}"]`);
        if (themeInput) themeInput.checked = true;
    }

    // Restore expansion mode
    if (state.settings.expandMode) {
        const expandInput = document.querySelector(`input[name="expand-mode"][value="${state.settings.expandMode}"]`);
        if (expandInput) expandInput.checked = true;
    }

    // Restore model selection
    if (state.settings.defaultModel) {
        const modelSelect = document.getElementById('model-select');
        if (modelSelect) modelSelect.value = state.settings.defaultModel;
    }
}

async function loadGallery() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    // Show loading state
    grid.innerHTML = `
        <div class="gallery-loading">
            <div class="skeleton" style="width: 220px; height: 160px;"></div>
            <div class="skeleton" style="width: 220px; height: 160px;"></div>
            <div class="skeleton" style="width: 220px; height: 160px;"></div>
        </div>
    `;

    try {
        const worlds = await window.splatverse?.getWorlds() || [];

        if (worlds.length === 0) {
            grid.innerHTML = `
                <div class="gallery-empty">
                    <span class="empty-icon">🪐</span>
                    <p>No worlds saved yet</p>
                    <p class="empty-hint">Create your first world to see it here</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = worlds.map(world => {
            const thumbnailHtml = world.thumbnail_path
                ? `<img src="${world.thumbnail_path}" alt="${escapeHtml(world.name)}" loading="lazy" onerror="this.style.display='none'">`
                : `<div class="gallery-card-placeholder">🌌</div>`;

            const date = world.created_at ? new Date(world.created_at).toLocaleDateString() : 'Unknown date';

            return `
                <div class="gallery-card" data-world-id="${world.id}">
                    <div class="gallery-card-image">
                        ${thumbnailHtml}
                    </div>
                    <div class="gallery-card-info">
                        <div class="gallery-card-title">${escapeHtml(world.name || 'Untitled')}</div>
                        <div class="gallery-card-meta">${date}</div>
                    </div>
                    <button class="gallery-card-delete" data-delete="${world.id}" title="Delete world">×</button>
                </div>
            `;
        }).join('');

        // Add click handlers
        grid.querySelectorAll('.gallery-card').forEach(card => {
            card.addEventListener('click', (e) => {
                if (e.target.matches('.gallery-card-delete')) return;
                const worldId = card.dataset.worldId;
                loadWorldFromGallery(worldId);
            });
        });

        grid.querySelectorAll('.gallery-card-delete').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const worldId = btn.dataset.delete;

                // Confirm deletion
                if (!confirm('Delete this world? This cannot be undone.')) return;

                try {
                    await window.splatverse?.deleteWorld(worldId);
                    loadGallery(); // Refresh
                } catch (err) {
                    console.error('Failed to delete world:', err);
                    showToast('Failed to delete world', 'error');
                }
            });
        });

    } catch (e) {
        console.error('Failed to load gallery:', e);
        grid.innerHTML = `
            <div class="gallery-empty">
                <span class="empty-icon">⚠️</span>
                <p>Failed to load gallery</p>
                <p class="empty-hint">${escapeHtml(e.message)}</p>
            </div>
        `;
    }
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function loadWorldFromGallery(worldId) {
    try {
        const world = await window.splatverse?.getWorld(worldId);

        if (!world?.worldData?.splatUrl) {
            showToast('World data not found or corrupted', 'error');
            return;
        }

        hideModal('gallery-modal');
        showProgress('Loading world...');

        // Clear existing chunks
        state.chunkManager.clear();

        // Load chunks from database
        const savedChunks = await window.splatverse?.getChunks(worldId) || [];
        console.log(`Found ${savedChunks.length} chunks in database for world ${worldId}`);

        if (savedChunks.length > 0) {
            // Load all saved chunks
            for (let i = 0; i < savedChunks.length; i++) {
                const chunk = savedChunks[i];
                updateProgress(`Loading chunk ${i + 1}/${savedChunks.length}...`, (i / savedChunks.length) * 80);

                await state.chunkManager.addChunk({
                    id: chunk.id,
                    worldLabsId: chunk.worldLabsId,
                    splatUrl: chunk.splatUrl,
                    colliderUrl: chunk.colliderUrl,
                    position: chunk.position || { x: 0, y: 0, z: 0 },
                    prompt: chunk.prompt,
                    connections: chunk.connections || []
                });
            }

            // Create portal visuals for connections (skip connection updates since we loaded from DB)
            updateProgress('Creating portals...', 90);
            for (const chunk of savedChunks) {
                if (chunk.connections && chunk.connections.length > 0) {
                    for (const conn of chunk.connections) {
                        // Calculate portal position at chunk edge
                        const portalPos = {
                            x: chunk.position.x + (conn.direction === 'east' ? 20 : conn.direction === 'west' ? -20 : 0),
                            y: 0,
                            z: chunk.position.z + (conn.direction === 'north' ? -20 : conn.direction === 'south' ? 20 : 0)
                        };
                        state.chunkManager.createPortal(chunk.id, conn.toChunk, portalPos, conn.direction, true);
                    }
                }
            }
        } else {
            // No saved chunks - create origin chunk from world data
            const chunkId = crypto.randomUUID();
            await state.chunkManager.addChunk({
                id: chunkId,
                worldLabsId: world.worldData.id,
                splatUrl: world.worldData.splatUrl,
                colliderUrl: world.worldData.colliderUrl,
                position: { x: 0, y: 0, z: 0 },
                prompt: world.prompt || world.worldData.prompt,
                connections: []
            });

            // Save this as the origin chunk
            try {
                await window.splatverse?.saveChunk({
                    id: chunkId,
                    worldId: worldId,
                    worldLabsId: world.worldData.id,
                    splatUrl: world.worldData.splatUrl,
                    colliderUrl: world.worldData.colliderUrl,
                    position: { x: 0, y: 0, z: 0 },
                    prompt: world.prompt,
                    connections: [],
                    thumbnailUrl: world.worldData.thumbnailUrl
                });
                console.log('Saved origin chunk to database');
            } catch (e) {
                console.warn('Could not save origin chunk:', e);
            }
        }

        state.currentWorld = {
            ...world.worldData,
            id: worldId,
            name: world.name,
            prompt: world.prompt
        };

        // Update UI
        const chunkCount = state.chunkManager.getAllChunks().length;
        document.getElementById('info-prompt').textContent = world.prompt || '-';
        document.getElementById('info-chunks').textContent = chunkCount.toString();
        document.getElementById('expand-btn')?.classList.remove('hidden');

        // Reset camera
        const camera = getCamera();
        if (camera) {
            camera.position.set(0, 1.6, 0);
            camera.lookAt(0, 1.6, -5);
        }

        hideProgress();
        console.log('✨ World loaded from gallery');

    } catch (e) {
        console.error('Failed to load world:', e);
        hideProgress();
        showToast('Failed to load world: ' + e.message, 'error', 5000);
    }
}

async function handleExpandWorld() {
    if (state.isGenerating || !state.currentWorld) return;

    // Use boundary direction if at boundary, otherwise default to north
    const direction = state.boundaryDirection || 'north';

    const themeMode = document.querySelector('input[name="theme-mode"]:checked')?.value || 'same';
    let prompt = state.currentWorld.prompt;

    if (themeMode === 'evolving') {
        // Add variation to the prompt
        const variations = [
            'transitioning into a new area with',
            'opening up to reveal',
            'connecting to a mysterious',
            'leading into an ancient'
        ];
        const variation = variations[Math.floor(Math.random() * variations.length)];
        prompt = `${prompt}, ${variation} new terrain`;
    }

    state.isGenerating = true;
    showProgress('Expanding world...');

    try {
        const model = document.getElementById('model-select')?.value || 'Marble 0.1-mini';
        const operationData = await generateFromText(prompt, 'Expansion', model, null);

        updateProgress('Waiting for generation...', 20);
        const worldData = await pollGeneration(operationData.operation_id);

        // Get the new chunk's splat URL
        const splatUrl = worldData.assets?.splats?.spz_urls?.['500k']
            || worldData.assets?.splats?.spz_urls?.full_res;

        if (!splatUrl) {
            throw new Error('No splat data in response');
        }

        // Calculate position for the new chunk
        const newPosition = state.chunkManager.calculateNewChunkPosition(
            state.chunkManager.activeChunkId,
            direction
        );

        // Add the new chunk
        updateProgress('Loading expansion...', 90);
        const chunkId = crypto.randomUUID();
        await state.chunkManager.addChunk({
            id: chunkId,
            worldLabsId: worldData.id,
            splatUrl,
            colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
            position: newPosition,
            prompt,
            connections: [{ toChunk: state.chunkManager.activeChunkId, direction: getOppositeDirection(direction) }]
        });

        // Create portals between chunks
        const activeChunk = state.chunkManager.getChunk(state.chunkManager.activeChunkId);
        const portalPos = {
            x: activeChunk.position.x + (direction === 'east' ? 20 : direction === 'west' ? -20 : 0),
            y: 0,
            z: activeChunk.position.z + (direction === 'north' ? -20 : direction === 'south' ? 20 : 0)
        };

        state.chunkManager.createPortal(
            state.chunkManager.activeChunkId,
            chunkId,
            portalPos,
            direction
        );

        // Create return portal
        const returnPortalPos = {
            x: newPosition.x + (direction === 'east' ? -20 : direction === 'west' ? 20 : 0),
            y: 0,
            z: newPosition.z + (direction === 'north' ? 20 : direction === 'south' ? -20 : 0)
        };

        state.chunkManager.createPortal(
            chunkId,
            state.chunkManager.activeChunkId,
            returnPortalPos,
            getOppositeDirection(direction)
        );

        // Save the new chunk to database
        try {
            await window.splatverse?.saveChunk({
                id: chunkId,
                worldId: state.currentWorld.id,
                worldLabsId: worldData.id,
                splatUrl,
                colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
                position: newPosition,
                prompt,
                connections: [{ toChunk: state.chunkManager.activeChunkId, direction: getOppositeDirection(direction) }],
                thumbnailUrl: worldData.assets?.thumbnail_url
            });

            // Update the active chunk's connections in the database
            const activeChunkData = state.chunkManager.getChunk(state.chunkManager.activeChunkId);
            await window.splatverse?.updateChunk(state.chunkManager.activeChunkId, {
                connections: activeChunkData.connections
            });

            console.log('Expansion chunk saved to database');
        } catch (e) {
            console.warn('Could not save expansion chunk:', e);
        }

        // Update chunk count display
        document.getElementById('info-chunks').textContent = state.chunkManager.getAllChunks().length;

        hideProgress();
        state.isGenerating = false;
        state.atBoundary = false;

        showToast('World expanded successfully!', 'success');
        console.log('✨ World expanded!');

    } catch (error) {
        console.error('Expansion failed:', error);
        hideProgress();
        state.isGenerating = false;
        showToast('Failed to expand world: ' + error.message, 'error', 5000);
    }
}

/**
 * Handle entering a portal and generating a new chunk
 */
async function handleEnterPortal() {
    if (state.isGenerating || !state.currentWorld) return;

    const portalPrompt = document.getElementById('portal-prompt')?.value.trim();
    const continueTheme = document.getElementById('portal-continue-theme')?.checked;

    // Build the prompt for the new area
    let prompt;
    if (continueTheme && state.currentWorld.prompt) {
        // Continuation of the theme with optional user additions
        prompt = portalPrompt
            ? `${state.currentWorld.prompt}, transitioning to ${portalPrompt}`
            : `${state.currentWorld.prompt}, continuing into a new area`;
    } else {
        // Pure user prompt or default
        prompt = portalPrompt || 'A mysterious new realm';
    }

    // Close the modal
    hideModal('portal-modal');
    document.getElementById('portal-prompt').value = '';

    state.isGenerating = true;
    showProgress('Generating new realm...');

    try {
        const model = document.getElementById('model-select')?.value || 'Marble 0.1-mini';
        const operationData = await generateFromText(prompt, 'Portal Realm', model, null);

        updateProgress('Waiting for generation...', 20);
        const worldData = await pollGeneration(operationData.operation_id);

        // Get the new chunk's splat URL
        const splatUrl = worldData.assets?.splats?.spz_urls?.['500k']
            || worldData.assets?.splats?.spz_urls?.full_res;

        if (!splatUrl) {
            throw new Error('No splat data in response');
        }

        // Calculate position for the new chunk based on portal direction
        const direction = state.currentPortal?.direction || state.boundaryDirection || 'north';
        const newPosition = state.chunkManager.calculateNewChunkPosition(
            state.chunkManager.activeChunkId,
            direction
        );

        // Add the new chunk
        updateProgress('Loading new realm...', 90);
        const chunkId = crypto.randomUUID();
        await state.chunkManager.addChunk({
            id: chunkId,
            worldLabsId: worldData.id,
            splatUrl,
            colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
            position: newPosition,
            prompt,
            connections: [{ toChunk: state.chunkManager.activeChunkId, direction: getOppositeDirection(direction) }]
        });

        // Update the portal to point to the new chunk
        if (state.currentPortal) {
            state.currentPortal.toChunk = chunkId;
        }

        // Create a return portal in the new chunk
        const returnPortalPos = {
            x: newPosition.x,
            y: 0,
            z: newPosition.z + (direction === 'north' ? 20 : direction === 'south' ? -20 : 0)
        };
        if (direction === 'east') returnPortalPos.x -= 20;
        if (direction === 'west') returnPortalPos.x += 20;

        state.chunkManager.createPortal(
            chunkId,
            state.chunkManager.activeChunkId,
            returnPortalPos,
            getOppositeDirection(direction)
        );

        // Save the new chunk to database
        try {
            await window.splatverse?.saveChunk({
                id: chunkId,
                worldId: state.currentWorld.id,
                worldLabsId: worldData.id,
                splatUrl,
                colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
                position: newPosition,
                prompt,
                connections: [{ toChunk: state.chunkManager.activeChunkId, direction: getOppositeDirection(direction) }],
                thumbnailUrl: worldData.assets?.thumbnail_url
            });

            // Update the active chunk's connections in the database
            const activeChunkData = state.chunkManager.getChunk(state.chunkManager.activeChunkId);
            await window.splatverse?.updateChunk(state.chunkManager.activeChunkId, {
                connections: activeChunkData.connections
            });

            console.log('Portal chunk saved to database');
        } catch (e) {
            console.warn('Could not save portal chunk:', e);
        }

        // Update chunk count display
        document.getElementById('info-chunks').textContent = state.chunkManager.getAllChunks().length;

        hideProgress();
        state.isGenerating = false;
        state.currentPortal = null;

        showToast('New realm discovered!', 'success');
        console.log('✨ New chunk generated and connected!');

    } catch (error) {
        console.error('Portal generation failed:', error);
        hideProgress();
        state.isGenerating = false;
        showToast('Failed to generate new realm: ' + error.message, 'error', 5000);
    }
}

/**
 * Get the opposite direction
 */
function getOppositeDirection(direction) {
    const opposites = {
        north: 'south',
        south: 'north',
        east: 'west',
        west: 'east'
    };
    return opposites[direction] || 'south';
}

// Start the app
console.log('📦 app.js registering DOMContentLoaded listener');
document.addEventListener('DOMContentLoaded', () => {
    console.log('📦 DOMContentLoaded fired, calling init()');
    init();
});
