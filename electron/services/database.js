/**
 * Database Service
 * SQLite database for storing worlds and chunks locally
 */

import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';

class DatabaseService {
    constructor() {
        this.db = null;
        this.dbPath = null;
    }

    init() {
        // Create data directory if needed
        const userDataPath = app.getPath('userData');
        const dataDir = join(userDataPath, 'splatverse-data');

        if (!existsSync(dataDir)) {
            mkdirSync(dataDir, { recursive: true });
        }

        this.dbPath = join(dataDir, 'gallery.db');
        this.db = new Database(this.dbPath);

        // Enable foreign keys
        this.db.pragma('foreign_keys = ON');

        // Create tables
        this.createTables();

        return this;
    }

    createTables() {
        // Worlds table
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS worlds (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        prompt TEXT,
        model TEXT,
        seed INTEGER,
        thumbnail_path TEXT,
        world_data TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Chunks table
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS chunks (
        id TEXT PRIMARY KEY,
        world_id TEXT NOT NULL,
        world_labs_id TEXT,
        prompt TEXT,
        position_x REAL DEFAULT 0,
        position_y REAL DEFAULT 0,
        position_z REAL DEFAULT 0,
        splat_url TEXT,
        collider_url TEXT,
        pano_url TEXT,
        thumbnail_url TEXT,
        connections TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (world_id) REFERENCES worlds(id) ON DELETE CASCADE
      )
    `);

        // Create indexes
        this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_chunks_world_id ON chunks(world_id)
    `);
    }

    // ============================================
    // World Operations
    // ============================================

    saveWorld(worldData) {
        const stmt = this.db.prepare(`
      INSERT INTO worlds (id, name, prompt, model, seed, thumbnail_path, world_data)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

        const id = worldData.id || crypto.randomUUID();

        stmt.run(
            id,
            worldData.name,
            worldData.prompt,
            worldData.model,
            worldData.seed,
            worldData.thumbnailPath,
            JSON.stringify(worldData.worldData || {})
        );

        return id;
    }

    getAllWorlds() {
        const stmt = this.db.prepare(`
      SELECT * FROM worlds ORDER BY created_at DESC
    `);

        return stmt.all().map(row => ({
            ...row,
            worldData: JSON.parse(row.world_data || '{}')
        }));
    }

    getWorld(id) {
        const stmt = this.db.prepare(`
      SELECT * FROM worlds WHERE id = ?
    `);

        const row = stmt.get(id);
        if (!row) return null;

        return {
            ...row,
            worldData: JSON.parse(row.world_data || '{}')
        };
    }

    updateWorld(id, data) {
        const fields = [];
        const values = [];

        if (data.name !== undefined) {
            fields.push('name = ?');
            values.push(data.name);
        }
        if (data.prompt !== undefined) {
            fields.push('prompt = ?');
            values.push(data.prompt);
        }
        if (data.thumbnailPath !== undefined) {
            fields.push('thumbnail_path = ?');
            values.push(data.thumbnailPath);
        }
        if (data.worldData !== undefined) {
            fields.push('world_data = ?');
            values.push(JSON.stringify(data.worldData));
        }

        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(id);

        const stmt = this.db.prepare(`
      UPDATE worlds SET ${fields.join(', ')} WHERE id = ?
    `);

        return stmt.run(...values);
    }

    deleteWorld(id) {
        const stmt = this.db.prepare(`
      DELETE FROM worlds WHERE id = ?
    `);
        return stmt.run(id);
    }

    // ============================================
    // Chunk Operations
    // ============================================

    saveChunk(chunkData) {
        const stmt = this.db.prepare(`
      INSERT INTO chunks (
        id, world_id, world_labs_id, prompt,
        position_x, position_y, position_z,
        splat_url, collider_url, pano_url, thumbnail_url, connections
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

        const id = chunkData.id || crypto.randomUUID();
        const position = chunkData.position || { x: 0, y: 0, z: 0 };

        stmt.run(
            id,
            chunkData.worldId,
            chunkData.worldLabsId,
            chunkData.prompt,
            position.x,
            position.y,
            position.z,
            chunkData.splatUrl,
            chunkData.colliderUrl,
            chunkData.panoUrl,
            chunkData.thumbnailUrl,
            JSON.stringify(chunkData.connections || [])
        );

        return id;
    }

    getChunks(worldId) {
        const stmt = this.db.prepare(`
      SELECT * FROM chunks WHERE world_id = ? ORDER BY created_at ASC
    `);

        return stmt.all(worldId).map(row => ({
            id: row.id,
            worldId: row.world_id,
            worldLabsId: row.world_labs_id,
            prompt: row.prompt,
            position: {
                x: row.position_x,
                y: row.position_y,
                z: row.position_z
            },
            splatUrl: row.splat_url,
            colliderUrl: row.collider_url,
            panoUrl: row.pano_url,
            thumbnailUrl: row.thumbnail_url,
            connections: JSON.parse(row.connections || '[]'),
            createdAt: row.created_at
        }));
    }

    getChunk(id) {
        const stmt = this.db.prepare(`
      SELECT * FROM chunks WHERE id = ?
    `);

        const row = stmt.get(id);
        if (!row) return null;

        return {
            id: row.id,
            worldId: row.world_id,
            worldLabsId: row.world_labs_id,
            prompt: row.prompt,
            position: {
                x: row.position_x,
                y: row.position_y,
                z: row.position_z
            },
            splatUrl: row.splat_url,
            colliderUrl: row.collider_url,
            panoUrl: row.pano_url,
            thumbnailUrl: row.thumbnail_url,
            connections: JSON.parse(row.connections || '[]'),
            createdAt: row.created_at
        };
    }

    updateChunk(id, data) {
        const fields = [];
        const values = [];

        if (data.position !== undefined) {
            fields.push('position_x = ?', 'position_y = ?', 'position_z = ?');
            values.push(data.position.x, data.position.y, data.position.z);
        }
        if (data.connections !== undefined) {
            fields.push('connections = ?');
            values.push(JSON.stringify(data.connections));
        }
        if (data.prompt !== undefined) {
            fields.push('prompt = ?');
            values.push(data.prompt);
        }

        values.push(id);

        const stmt = this.db.prepare(`
      UPDATE chunks SET ${fields.join(', ')} WHERE id = ?
    `);

        return stmt.run(...values);
    }

    deleteChunk(id) {
        const stmt = this.db.prepare(`
      DELETE FROM chunks WHERE id = ?
    `);
        return stmt.run(id);
    }

    // Cleanup
    close() {
        if (this.db) {
            this.db.close();
        }
    }
}

export default DatabaseService;
