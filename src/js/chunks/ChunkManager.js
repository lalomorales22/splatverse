/**
 * Chunk Manager
 * Manages multiple world chunks and their connections
 */

import * as THREE from 'three';
import { getScene, addSplatChunk, removeSplatChunk } from '../scene.js';

export class ChunkManager {
    constructor() {
        // Map of chunk ID to chunk data
        this.chunks = new Map();

        // The origin chunk (first generated)
        this.originChunkId = null;

        // Current active chunk (player is in)
        this.activeChunkId = null;

        // Portals in the scene
        this.portals = [];
    }

    /**
     * Add a chunk to the world
     */
    async addChunk(chunkData) {
        const {
            id,
            worldLabsId,
            splatUrl,
            colliderUrl,
            position = { x: 0, y: 0, z: 0 },
            prompt,
            connections = []
        } = chunkData;

        // Load the splat
        const splatMesh = await addSplatChunk(splatUrl, position, id);

        // Store chunk data
        const chunk = {
            id,
            worldLabsId,
            splatUrl,
            colliderUrl,
            position,
            prompt,
            connections,
            mesh: splatMesh,
            loaded: true
        };

        this.chunks.set(id, chunk);

        // Set as origin if first chunk
        if (!this.originChunkId) {
            this.originChunkId = id;
            this.activeChunkId = id;

            // Hide grid on first chunk load
            const scene = getScene();
            const grid = scene?.getObjectByName('ground-grid');
            if (grid) grid.visible = false;
        }

        console.log(`📦 Added chunk ${id} at (${position.x}, ${position.y}, ${position.z})`);
        return chunk;
    }

    /**
     * Remove a chunk from the world
     */
    removeChunk(chunkId) {
        const chunk = this.chunks.get(chunkId);
        if (!chunk) return false;

        removeSplatChunk(chunkId);
        this.chunks.delete(chunkId);

        // Remove associated portals
        this.portals = this.portals.filter(p => {
            if (p.fromChunk === chunkId || p.toChunk === chunkId) {
                if (p.mesh) {
                    getScene()?.remove(p.mesh);
                }
                return false;
            }
            return true;
        });

        console.log(`🗑️ Removed chunk ${chunkId}`);
        return true;
    }

    /**
     * Get a chunk by ID
     */
    getChunk(chunkId) {
        return this.chunks.get(chunkId);
    }

    /**
     * Get all chunks
     */
    getAllChunks() {
        return Array.from(this.chunks.values());
    }

    /**
     * Find chunk at a position
     */
    getChunkAtPosition(position) {
        // For now, simple distance-based detection
        // Could be improved with proper boundary detection
        const chunkRadius = 25; // Approximate chunk radius

        for (const [id, chunk] of this.chunks) {
            const distance = Math.sqrt(
                Math.pow(position.x - chunk.position.x, 2) +
                Math.pow(position.z - chunk.position.z, 2)
            );

            if (distance < chunkRadius) {
                return chunk;
            }
        }

        return null;
    }

    /**
     * Update active chunk based on player position
     */
    updateActiveChunk(playerPosition) {
        const chunk = this.getChunkAtPosition(playerPosition);
        if (chunk && chunk.id !== this.activeChunkId) {
            this.activeChunkId = chunk.id;
            console.log(`📍 Entered chunk ${chunk.id}`);
            return chunk;
        }
        return null;
    }

    /**
     * Create a portal between two chunks
     * @param {boolean} skipConnectionUpdate - If true, don't add to chunk.connections (used when loading from DB)
     */
    createPortal(fromChunkId, toChunkId, position, direction = 'north', skipConnectionUpdate = false) {
        const scene = getScene();
        if (!scene) return null;

        // Check for duplicate portal
        const portalId = `${fromChunkId}-${toChunkId}`;
        if (this.portals.some(p => p.id === portalId)) {
            return null; // Portal already exists
        }

        // Create portal visual
        const portalGeometry = new THREE.TorusGeometry(1.5, 0.1, 16, 32);
        const portalMaterial = new THREE.MeshStandardMaterial({
            color: 0x047857,
            emissive: 0x047857,
            emissiveIntensity: 0.5,
            transparent: true,
            opacity: 0.8
        });

        const portalMesh = new THREE.Mesh(portalGeometry, portalMaterial);
        portalMesh.position.set(position.x, position.y + 1.5, position.z);

        // Rotate based on direction
        switch (direction) {
            case 'north':
                portalMesh.rotation.x = Math.PI / 2;
                break;
            case 'south':
                portalMesh.rotation.x = -Math.PI / 2;
                break;
            case 'east':
                portalMesh.rotation.y = Math.PI / 2;
                portalMesh.rotation.x = Math.PI / 2;
                break;
            case 'west':
                portalMesh.rotation.y = -Math.PI / 2;
                portalMesh.rotation.x = Math.PI / 2;
                break;
        }

        scene.add(portalMesh);

        // Add glow effect
        const glowGeometry = new THREE.TorusGeometry(1.5, 0.3, 16, 32);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0x047857,
            transparent: true,
            opacity: 0.3
        });
        const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        glowMesh.position.copy(portalMesh.position);
        glowMesh.rotation.copy(portalMesh.rotation);
        scene.add(glowMesh);

        // Store portal data
        const portal = {
            id: `${fromChunkId}-${toChunkId}`,
            fromChunk: fromChunkId,
            toChunk: toChunkId,
            position,
            direction,
            mesh: portalMesh,
            glowMesh
        };

        this.portals.push(portal);

        // Update chunk connections (skip if loading from database)
        if (!skipConnectionUpdate) {
            const fromChunk = this.chunks.get(fromChunkId);
            if (fromChunk) {
                // Check if connection already exists
                const existingConn = fromChunk.connections.find(c => c.toChunk === toChunkId);
                if (!existingConn) {
                    fromChunk.connections.push({
                        toChunk: toChunkId,
                        portalPosition: position,
                        direction
                    });
                }
            }
        }

        console.log(`🌀 Created portal from ${fromChunkId} to ${toChunkId || 'unexplored'}`);
        return portal;
    }

    /**
     * Create an unexplored portal (for expansion)
     */
    createExpansionPortal(position, direction) {
        return this.createPortal(this.activeChunkId, null, position, direction);
    }

    /**
     * Check if player is near a portal
     */
    checkPortalProximity(playerPosition, threshold = 2) {
        for (const portal of this.portals) {
            const distance = Math.sqrt(
                Math.pow(playerPosition.x - portal.position.x, 2) +
                Math.pow(playerPosition.z - portal.position.z, 2)
            );

            if (distance < threshold) {
                return portal;
            }
        }
        return null;
    }

    /**
     * Calculate position for a new chunk based on direction
     */
    calculateNewChunkPosition(fromChunkId, direction) {
        const fromChunk = this.chunks.get(fromChunkId);
        if (!fromChunk) return { x: 0, y: 0, z: 0 };

        const offset = 40; // Chunk separation distance
        const pos = { ...fromChunk.position };

        switch (direction) {
            case 'north':
                pos.z -= offset;
                break;
            case 'south':
                pos.z += offset;
                break;
            case 'east':
                pos.x += offset;
                break;
            case 'west':
                pos.x -= offset;
                break;
        }

        return pos;
    }

    /**
     * Get chunk layout for editor visualization
     */
    getLayout() {
        const chunks = [];
        const portals = [];

        for (const [id, chunk] of this.chunks) {
            chunks.push({
                id,
                position: chunk.position,
                prompt: chunk.prompt,
                isOrigin: id === this.originChunkId,
                isActive: id === this.activeChunkId
            });
        }

        for (const portal of this.portals) {
            portals.push({
                id: portal.id,
                from: portal.fromChunk,
                to: portal.toChunk,
                position: portal.position,
                direction: portal.direction
            });
        }

        return { chunks, portals };
    }

    /**
     * Clear all chunks
     */
    clear() {
        // Get all chunk IDs first to avoid modifying map during iteration
        const chunkIds = Array.from(this.chunks.keys());
        for (const id of chunkIds) {
            this.removeChunk(id);
        }
        this.originChunkId = null;
        this.activeChunkId = null;
    }
}
