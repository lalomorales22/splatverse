/**
 * Chunk Editor
 * 2D top-down view for managing world chunks
 */

// State
let selectedWorld = null;
let selectedChunk = null;
let chunks = [];
let mapZoom = 1;
let mapOffset = { x: 0, y: 0 };
let isDragging = false;
let isDraggingChunk = false;
let draggedChunk = null;
let dragStart = { x: 0, y: 0 };
let isGenerating = false;

// Canvas
let canvas, ctx;

// Initialize
document.addEventListener('DOMContentLoaded', init);

async function init() {
    console.log('🗺️ Chunk Editor initializing...');

    // Setup canvas
    canvas = document.getElementById('map-canvas');
    ctx = canvas.getContext('2d');
    resizeCanvas();

    // Load worlds
    await loadWorlds();

    // Event listeners
    setupEventListeners();

    // Initial render
    render();

    console.log('✨ Chunk Editor ready');
}

function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
}

window.addEventListener('resize', () => {
    resizeCanvas();
    render();
});

async function loadWorlds() {
    try {
        const worlds = await window.splatverse?.getWorlds() || [];
        const select = document.getElementById('world-select');

        select.innerHTML = '<option value="">Select a world...</option>';
        worlds.forEach(world => {
            const option = document.createElement('option');
            option.value = world.id;
            option.textContent = world.name;
            select.appendChild(option);
        });
    } catch (e) {
        console.error('Failed to load worlds:', e);
    }
}

async function loadChunks(worldId) {
    try {
        chunks = await window.splatverse?.getChunks(worldId) || [];
        renderChunkList();
        render();
    } catch (e) {
        console.error('Failed to load chunks:', e);
        chunks = [];
    }
}

function renderChunkList() {
    const list = document.getElementById('chunk-list');

    if (chunks.length === 0) {
        list.innerHTML = `
            <p class="empty-hint" style="text-align: center; padding: var(--space-4);">
                No chunks in this world
            </p>
        `;
        return;
    }

    list.innerHTML = chunks.map((chunk, index) => `
        <div class="chunk-item ${selectedChunk?.id === chunk.id ? 'selected' : ''}" data-chunk-id="${chunk.id}">
            <div class="chunk-icon">${index === 0 ? '🏠' : '📦'}</div>
            <div class="chunk-info">
                <div class="chunk-name">Chunk ${index + 1}</div>
                <div class="chunk-meta">${chunk.prompt?.slice(0, 30) || 'No prompt'}...</div>
            </div>
        </div>
    `).join('');

    // Add click handlers
    list.querySelectorAll('.chunk-item').forEach(item => {
        item.addEventListener('click', () => {
            const chunkId = item.dataset.chunkId;
            selectChunk(chunkId);
        });
    });
}

function selectChunk(chunkId) {
    selectedChunk = chunks.find(c => c.id === chunkId);
    renderChunkList();
    renderProperties();
    render();
}

function renderProperties() {
    const propertiesPanel = document.getElementById('chunk-properties');
    const placeholder = document.getElementById('preview-placeholder');

    if (!selectedChunk) {
        propertiesPanel.style.display = 'none';
        placeholder.textContent = 'Select a chunk to preview';
        return;
    }

    propertiesPanel.style.display = 'block';

    // Update fields
    document.getElementById('chunk-prompt').value = selectedChunk.prompt || '';
    document.getElementById('chunk-pos-x').value = selectedChunk.position?.x || 0;
    document.getElementById('chunk-pos-y').value = selectedChunk.position?.y || 0;
    document.getElementById('chunk-pos-z').value = selectedChunk.position?.z || 0;

    // Preview - show thumbnail if available
    console.log('Chunk thumbnail URL:', selectedChunk.thumbnailUrl);
    if (selectedChunk.thumbnailUrl) {
        placeholder.innerHTML = `
            <img src="${selectedChunk.thumbnailUrl}"
                 style="width:100%;height:100%;object-fit:cover;"
                 onerror="this.parentElement.innerHTML='<div style=\\'height:100%;display:flex;align-items:center;justify-content:center;color:#666;\\'>Preview unavailable</div>'"
            >`;
    } else {
        // Show prompt-based placeholder
        const promptPreview = selectedChunk.prompt?.slice(0, 50) || 'No prompt';
        placeholder.innerHTML = `
            <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#666;padding:1rem;text-align:center;">
                <div style="font-size:2rem;margin-bottom:0.5rem;">📦</div>
                <div style="font-size:0.75rem;">${promptPreview}...</div>
            </div>`;
    }

    // Connections
    const connList = document.getElementById('chunk-connections');
    if (selectedChunk.connections?.length > 0) {
        connList.innerHTML = selectedChunk.connections.map(conn => {
            const targetChunk = chunks.find(c => c.id === conn.toChunk);
            const targetIndex = chunks.indexOf(targetChunk) + 1;
            return `
                <div class="chunk-item" style="padding: var(--space-2);">
                    <span>🌀</span>
                    <span>${conn.direction} → Chunk ${targetIndex || '?'}</span>
                    <button class="btn-icon remove-connection" data-to="${conn.toChunk}" data-direction="${conn.direction}" title="Remove">×</button>
                </div>
            `;
        }).join('');

        // Add remove handlers
        connList.querySelectorAll('.remove-connection').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeConnection(btn.dataset.to, btn.dataset.direction);
            });
        });
    } else {
        connList.innerHTML = '<p class="empty-hint">No connections</p>';
    }
}

function removeConnection(toChunkId, direction) {
    if (!selectedChunk) return;

    selectedChunk.connections = selectedChunk.connections.filter(
        c => !(c.toChunk === toChunkId && c.direction === direction)
    );

    renderProperties();
    render();
}

function setupEventListeners() {
    // World select
    document.getElementById('world-select')?.addEventListener('change', async (e) => {
        selectedWorld = e.target.value;
        selectedChunk = null;
        if (selectedWorld) {
            await loadChunks(selectedWorld);
        } else {
            chunks = [];
            renderChunkList();
            render();
        }
    });

    // Zoom controls
    document.getElementById('zoom-in')?.addEventListener('click', () => {
        mapZoom = Math.min(mapZoom * 1.2, 3);
        render();
    });

    document.getElementById('zoom-out')?.addEventListener('click', () => {
        mapZoom = Math.max(mapZoom / 1.2, 0.3);
        render();
    });

    document.getElementById('zoom-reset')?.addEventListener('click', () => {
        mapZoom = 1;
        mapOffset = { x: 0, y: 0 };
        render();
    });

    // Canvas interactions
    canvas.addEventListener('mousedown', handleCanvasMouseDown);
    canvas.addEventListener('mousemove', handleCanvasMouseMove);
    canvas.addEventListener('mouseup', handleCanvasMouseUp);
    canvas.addEventListener('mouseleave', handleCanvasMouseUp);
    canvas.addEventListener('click', handleCanvasClick);
    canvas.addEventListener('wheel', handleCanvasWheel);

    // Position inputs
    ['chunk-pos-x', 'chunk-pos-y', 'chunk-pos-z'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', () => {
            if (!selectedChunk) return;
            selectedChunk.position = {
                x: parseFloat(document.getElementById('chunk-pos-x').value) || 0,
                y: parseFloat(document.getElementById('chunk-pos-y').value) || 0,
                z: parseFloat(document.getElementById('chunk-pos-z').value) || 0
            };
            render();
        });
    });

    // Save changes
    document.getElementById('save-changes')?.addEventListener('click', saveChanges);

    // Delete chunk
    document.getElementById('delete-chunk')?.addEventListener('click', deleteSelectedChunk);

    // Add chunk
    document.getElementById('add-chunk')?.addEventListener('click', showAddChunkModal);

    // Add portal
    document.getElementById('add-portal')?.addEventListener('click', showAddPortalModal);

    // Modal close buttons
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) modal.classList.add('hidden');
        });
    });

    // Modal backdrop clicks
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', () => {
            const modal = backdrop.closest('.modal');
            if (modal && !isGenerating) modal.classList.add('hidden');
        });
    });

    // Generate chunk button
    document.getElementById('generate-chunk-btn')?.addEventListener('click', generateNewChunk);

    // Create portal button
    document.getElementById('create-portal-btn')?.addEventListener('click', createPortal);
}

function handleCanvasMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check if clicking on a chunk
    for (const chunk of chunks) {
        const screenPos = worldToScreen(chunk.position);
        const size = 30 * mapZoom;

        if (
            x >= screenPos.x - size &&
            x <= screenPos.x + size &&
            y >= screenPos.y - size &&
            y <= screenPos.y + size
        ) {
            // Start dragging this chunk
            isDraggingChunk = true;
            draggedChunk = chunk;
            dragStart = { x, y };
            canvas.style.cursor = 'grabbing';
            return;
        }
    }

    // Otherwise, pan the map
    if (e.button === 1 || (e.button === 0 && e.shiftKey) || e.button === 0) {
        isDragging = true;
        dragStart = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = 'grabbing';
    }
}

function handleCanvasMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDraggingChunk && draggedChunk) {
        // Move the chunk
        const worldPos = screenToWorld({ x, y });
        draggedChunk.position.x = Math.round(worldPos.x / 10) * 10; // Snap to grid
        draggedChunk.position.z = Math.round(worldPos.z / 10) * 10;
        render();

        // Update properties panel if this is selected chunk
        if (selectedChunk?.id === draggedChunk.id) {
            document.getElementById('chunk-pos-x').value = draggedChunk.position.x;
            document.getElementById('chunk-pos-z').value = draggedChunk.position.z;
        }
    } else if (isDragging) {
        mapOffset.x += e.clientX - dragStart.x;
        mapOffset.y += e.clientY - dragStart.y;
        dragStart = { x: e.clientX, y: e.clientY };
        render();
    } else {
        // Update cursor based on hover
        let hovering = false;
        for (const chunk of chunks) {
            const screenPos = worldToScreen(chunk.position);
            const size = 30 * mapZoom;

            if (
                x >= screenPos.x - size &&
                x <= screenPos.x + size &&
                y >= screenPos.y - size &&
                y <= screenPos.y + size
            ) {
                hovering = true;
                break;
            }
        }
        canvas.style.cursor = hovering ? 'grab' : 'default';
    }
}

function handleCanvasMouseUp() {
    if (isDraggingChunk && draggedChunk) {
        // Finished dragging chunk
        isDraggingChunk = false;
        draggedChunk = null;
    }
    isDragging = false;
    canvas.style.cursor = 'default';
}

function handleCanvasClick(e) {
    if (isDragging || isDraggingChunk) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Find clicked chunk
    for (const chunk of chunks) {
        const screenPos = worldToScreen(chunk.position);
        const size = 30 * mapZoom;

        if (
            x >= screenPos.x - size &&
            x <= screenPos.x + size &&
            y >= screenPos.y - size &&
            y <= screenPos.y + size
        ) {
            selectChunk(chunk.id);
            return;
        }
    }

    // Clicked empty space - deselect
    selectedChunk = null;
    renderChunkList();
    renderProperties();
    render();
}

function handleCanvasWheel(e) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    mapZoom = Math.max(0.3, Math.min(3, mapZoom * delta));
    render();
}

function worldToScreen(position) {
    const centerX = canvas.width / 2 + mapOffset.x;
    const centerY = canvas.height / 2 + mapOffset.y;

    // Use X and Z for 2D map (Y is up in 3D)
    return {
        x: centerX + (position.x || 0) * 2 * mapZoom,
        y: centerY + (position.z || 0) * 2 * mapZoom
    };
}

function screenToWorld(screenPos) {
    const centerX = canvas.width / 2 + mapOffset.x;
    const centerY = canvas.height / 2 + mapOffset.y;

    return {
        x: (screenPos.x - centerX) / (2 * mapZoom),
        y: 0,
        z: (screenPos.y - centerY) / (2 * mapZoom)
    };
}

function render() {
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    drawGrid();

    // Draw portal connections
    drawConnections();

    // Draw chunks
    drawChunks();
}

function drawGrid() {
    const gridSize = 40 * mapZoom;
    const centerX = canvas.width / 2 + mapOffset.x;
    const centerY = canvas.height / 2 + mapOffset.y;

    ctx.strokeStyle = '#1a1a24';
    ctx.lineWidth = 1;

    // Vertical lines
    const startX = (centerX % gridSize) - gridSize;
    for (let x = startX; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    // Horizontal lines
    const startY = (centerY % gridSize) - gridSize;
    for (let y = startY; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // Origin marker
    ctx.strokeStyle = '#333340';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(canvas.width, centerY);
    ctx.stroke();
}

function drawConnections() {
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 2;

    for (const chunk of chunks) {
        if (!chunk.connections) continue;

        const fromPos = worldToScreen(chunk.position);

        for (const conn of chunk.connections) {
            // Find target chunk
            const toChunk = chunks.find(c => c.id === conn.toChunk);
            if (!toChunk) continue;

            const toPos = worldToScreen(toChunk.position);

            ctx.beginPath();
            ctx.moveTo(fromPos.x, fromPos.y);
            ctx.lineTo(toPos.x, toPos.y);
            ctx.stroke();

            // Arrow head
            const angle = Math.atan2(toPos.y - fromPos.y, toPos.x - fromPos.x);
            const arrowSize = 10;
            ctx.beginPath();
            ctx.moveTo(toPos.x, toPos.y);
            ctx.lineTo(
                toPos.x - arrowSize * Math.cos(angle - Math.PI / 6),
                toPos.y - arrowSize * Math.sin(angle - Math.PI / 6)
            );
            ctx.lineTo(
                toPos.x - arrowSize * Math.cos(angle + Math.PI / 6),
                toPos.y - arrowSize * Math.sin(angle + Math.PI / 6)
            );
            ctx.closePath();
            ctx.fillStyle = '#7c3aed';
            ctx.fill();
        }
    }
}

function drawChunks() {
    const size = 30 * mapZoom;

    chunks.forEach((chunk, index) => {
        const pos = worldToScreen(chunk.position);
        const isSelected = selectedChunk?.id === chunk.id;
        const isOrigin = index === 0;
        const isBeingDragged = draggedChunk?.id === chunk.id;

        // Glow for selected
        if (isSelected || isBeingDragged) {
            ctx.shadowColor = '#7c3aed';
            ctx.shadowBlur = 20;
        }

        // Background
        ctx.fillStyle = isSelected ? '#22222e' : '#1a1a24';
        ctx.strokeStyle = isSelected ? '#7c3aed' : (isOrigin ? '#10b981' : '#333340');
        ctx.lineWidth = isSelected ? 3 : 2;

        // Draw rounded rect
        roundRect(ctx, pos.x - size, pos.y - size, size * 2, size * 2, 8);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;

        // Icon
        ctx.font = `${20 * mapZoom}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff';
        ctx.fillText(isOrigin ? '🏠' : '📦', pos.x, pos.y);

        // Label
        ctx.font = `${10 * mapZoom}px sans-serif`;
        ctx.fillStyle = '#888';
        ctx.fillText(`${index + 1}`, pos.x, pos.y + size + 12 * mapZoom);
    });
}

function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

// ============================================
// Add Chunk Functionality
// ============================================

function showAddChunkModal() {
    if (!selectedWorld) {
        alert('Please select a world first');
        return;
    }

    // Calculate suggested position based on existing chunks
    let suggestedX = 50;
    let suggestedZ = 0;

    if (chunks.length > 0) {
        // Find the rightmost chunk and place new one to its right
        const maxX = Math.max(...chunks.map(c => c.position?.x || 0));
        suggestedX = maxX + 50;
    }

    document.getElementById('new-chunk-x').value = suggestedX;
    document.getElementById('new-chunk-y').value = 0;
    document.getElementById('new-chunk-z').value = suggestedZ;

    document.getElementById('add-chunk-modal').classList.remove('hidden');
}

async function generateNewChunk() {
    const prompt = document.getElementById('new-chunk-prompt')?.value.trim();
    const model = document.getElementById('new-chunk-model')?.value || 'Marble 0.1-mini';
    const posX = parseFloat(document.getElementById('new-chunk-x')?.value) || 0;
    const posY = parseFloat(document.getElementById('new-chunk-y')?.value) || 0;
    const posZ = parseFloat(document.getElementById('new-chunk-z')?.value) || 0;

    if (!prompt) {
        alert('Please enter a prompt describing the new area');
        return;
    }

    if (!selectedWorld) {
        alert('Please select a world first');
        return;
    }

    // Hide add chunk modal, show progress modal
    document.getElementById('add-chunk-modal').classList.add('hidden');
    showGenerationProgress('Generating new chunk...');

    isGenerating = true;

    try {
        // Get API key
        const apiKey = await window.splatverse?.getApiKey();
        if (!apiKey) {
            throw new Error('API key not configured');
        }

        // Generate world via API
        updateGenerationProgress('Starting generation...', 10);

        const requestBody = {
            display_name: `Chunk - ${prompt.slice(0, 30)}`,
            model,
            world_prompt: {
                type: 'text',
                text_prompt: prompt
            }
        };

        const response = await fetch('https://api.worldlabs.ai/marble/v1/worlds:generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'WLT-Api-Key': apiKey
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.message || 'Failed to start generation');
        }

        const operationData = await response.json();

        // Poll for completion
        const worldData = await pollGeneration(operationData.operation_id, apiKey);

        // Get splat URL
        const splatUrl = worldData.assets?.splats?.spz_urls?.['500k']
            || worldData.assets?.splats?.spz_urls?.full_res;

        if (!splatUrl) {
            throw new Error('No splat data in response');
        }

        // Create chunk data (use camelCase to match database service)
        const chunkId = crypto.randomUUID();
        const newChunk = {
            id: chunkId,
            worldId: selectedWorld,
            worldLabsId: worldData.id,
            splatUrl: splatUrl,
            colliderUrl: worldData.assets?.mesh?.collider_mesh_url,
            position: { x: posX, y: posY, z: posZ },
            prompt: prompt,
            connections: [],
            thumbnailUrl: worldData.assets?.thumbnail_url
        };

        // Save to database
        await window.splatverse?.saveChunk(newChunk);

        // Add to local state (already has correct properties)
        chunks.push(newChunk);

        // Update UI
        renderChunkList();
        render();

        hideGenerationProgress();
        isGenerating = false;

        // Select the new chunk
        selectChunk(chunkId);

        console.log('✨ New chunk generated and added!');

    } catch (error) {
        console.error('Failed to generate chunk:', error);
        hideGenerationProgress();
        isGenerating = false;
        alert('Failed to generate chunk: ' + error.message);
    }
}

async function pollGeneration(operationId, apiKey) {
    const maxAttempts = 120;
    const pollInterval = 5000;

    for (let i = 0; i < maxAttempts; i++) {
        const response = await fetch(`https://api.worldlabs.ai/marble/v1/operations/${operationId}`, {
            headers: { 'WLT-Api-Key': apiKey }
        });

        const data = await response.json();
        const status = data.metadata?.progress?.status || 'PENDING';
        const description = data.metadata?.progress?.description || 'Processing...';

        updateGenerationProgress(description, 10 + (i / maxAttempts) * 80);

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

function showGenerationProgress(message) {
    document.getElementById('generation-status').textContent = message;
    document.getElementById('generation-detail').textContent = 'This may take a moment';
    document.getElementById('generation-modal').classList.remove('hidden');
}

function updateGenerationProgress(message, percent) {
    document.getElementById('generation-detail').textContent = message;

    // Update progress ring
    const progressBar = document.querySelector('#generation-modal .progress-bar');
    if (progressBar) {
        const circumference = 283; // 2 * PI * 45
        const offset = circumference - (percent / 100) * circumference;
        progressBar.style.strokeDashoffset = offset;
    }
}

function hideGenerationProgress() {
    document.getElementById('generation-modal').classList.add('hidden');
}

// ============================================
// Add Portal Functionality
// ============================================

function showAddPortalModal() {
    if (chunks.length < 2) {
        alert('You need at least 2 chunks to create a portal connection');
        return;
    }

    // Populate chunk selects
    const fromSelect = document.getElementById('portal-from-chunk');
    const toSelect = document.getElementById('portal-to-chunk');

    const options = chunks.map((chunk, index) => `
        <option value="${chunk.id}">Chunk ${index + 1}${index === 0 ? ' (Origin)' : ''}</option>
    `).join('');

    fromSelect.innerHTML = '<option value="">Select source chunk...</option>' + options;
    toSelect.innerHTML = '<option value="">Select destination chunk...</option>' + options;

    // Pre-select current chunk if one is selected
    if (selectedChunk) {
        fromSelect.value = selectedChunk.id;
    }

    document.getElementById('add-portal-modal').classList.remove('hidden');
}

function createPortal() {
    const fromChunkId = document.getElementById('portal-from-chunk')?.value;
    const toChunkId = document.getElementById('portal-to-chunk')?.value;
    const direction = document.getElementById('portal-direction')?.value;
    const bidirectional = document.getElementById('portal-bidirectional')?.checked;

    if (!fromChunkId || !toChunkId) {
        alert('Please select both source and destination chunks');
        return;
    }

    if (fromChunkId === toChunkId) {
        alert('Source and destination must be different chunks');
        return;
    }

    const fromChunk = chunks.find(c => c.id === fromChunkId);
    const toChunk = chunks.find(c => c.id === toChunkId);

    if (!fromChunk || !toChunk) {
        alert('Could not find selected chunks');
        return;
    }

    // Add connection to source chunk
    if (!fromChunk.connections) fromChunk.connections = [];

    // Check if connection already exists
    const existingConn = fromChunk.connections.find(c => c.toChunk === toChunkId);
    if (existingConn) {
        alert('A connection to this chunk already exists');
        return;
    }

    fromChunk.connections.push({
        toChunk: toChunkId,
        direction: direction
    });

    // Add reverse connection if bidirectional
    if (bidirectional) {
        if (!toChunk.connections) toChunk.connections = [];

        const reverseDirection = {
            north: 'south',
            south: 'north',
            east: 'west',
            west: 'east'
        }[direction];

        const existingReverse = toChunk.connections.find(c => c.toChunk === fromChunkId);
        if (!existingReverse) {
            toChunk.connections.push({
                toChunk: fromChunkId,
                direction: reverseDirection
            });
        }
    }

    // Close modal and update UI
    document.getElementById('add-portal-modal').classList.add('hidden');
    renderProperties();
    render();

    console.log('🌀 Portal connection created');
}

// ============================================
// Save & Delete
// ============================================

async function saveChanges() {
    if (chunks.length === 0) {
        alert('No chunks to save');
        return;
    }

    try {
        // Save all chunks
        for (const chunk of chunks) {
            await window.splatverse?.updateChunk(chunk.id, {
                position: chunk.position,
                connections: chunk.connections
            });
        }

        console.log('✅ All changes saved');
        alert('Changes saved!');
    } catch (e) {
        console.error('Failed to save:', e);
        alert('Failed to save changes: ' + e.message);
    }
}

async function deleteSelectedChunk() {
    if (!selectedChunk) return;

    const chunkIndex = chunks.indexOf(selectedChunk);
    if (chunkIndex === 0) {
        alert('Cannot delete the origin chunk. Delete the world instead.');
        return;
    }

    if (!confirm('Are you sure you want to delete this chunk? This will also remove any portal connections to it.')) {
        return;
    }

    try {
        await window.splatverse?.deleteChunk(selectedChunk.id);

        // Remove connections to this chunk from other chunks
        for (const chunk of chunks) {
            if (chunk.connections) {
                chunk.connections = chunk.connections.filter(c => c.toChunk !== selectedChunk.id);
            }
        }

        // Remove from local state
        chunks = chunks.filter(c => c.id !== selectedChunk.id);
        selectedChunk = null;

        renderChunkList();
        renderProperties();
        render();

        console.log('🗑️ Chunk deleted');
    } catch (e) {
        console.error('Failed to delete:', e);
        alert('Failed to delete chunk: ' + e.message);
    }
}
