/**
 * World Labs API Service
 * Handles all communication with the World Labs Marble API
 */

const API_BASE = 'https://api.worldlabs.ai/marble/v1';

class WorldLabsService {
    constructor(apiKey) {
        this.apiKey = apiKey;
    }

    async request(endpoint, options = {}) {
        const url = `${API_BASE}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            'WLT-Api-Key': this.apiKey,
            ...options.headers
        };

        const response = await fetch(url, {
            ...options,
            headers
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.message || `API error: ${response.status}`);
        }

        return response.json();
    }

    /**
     * Generate a world from a text prompt
     */
    async generateFromText(options) {
        const {
            displayName = 'Splatverse World',
            textPrompt,
            model = 'Marble 0.1-mini',
            seed = null,
            isPublic = false
        } = options;

        // Build request body, only include seed if it has a value
        const requestBody = {
            display_name: displayName,
            model,
            permission: { public: isPublic },
            world_prompt: {
                type: 'text',
                text_prompt: textPrompt
            }
        };

        if (seed !== null && seed !== undefined) {
            requestBody.seed = seed;
        }

        return this.request('/worlds:generate', {
            method: 'POST',
            body: JSON.stringify(requestBody)
        });
    }

    /**
     * Generate a world from an image URL
     */
    async generateFromImageUrl(options) {
        const {
            displayName = 'Splatverse World',
            imageUrl,
            textPrompt = null,
            isPano = false,
            model = 'Marble 0.1-mini',
            seed = null
        } = options;

        const worldPrompt = {
            type: 'image',
            image_prompt: {
                source: 'uri',
                uri: imageUrl
            },
            is_pano: isPano
        };

        if (textPrompt) {
            worldPrompt.text_prompt = textPrompt;
        }

        // Build request body, only include seed if it has a value
        const requestBody = {
            display_name: displayName,
            model,
            world_prompt: worldPrompt
        };

        if (seed !== null && seed !== undefined) {
            requestBody.seed = seed;
        }

        return this.request('/worlds:generate', {
            method: 'POST',
            body: JSON.stringify(requestBody)
        });
    }

    /**
     * Generate a world from a media asset (uploaded file)
     */
    async generateFromMediaAsset(options) {
        const {
            displayName = 'Splatverse World',
            mediaAssetId,
            type = 'image', // 'image' or 'video'
            textPrompt = null,
            isPano = false,
            model = 'Marble 0.1-mini',
            seed = null
        } = options;

        const promptKey = type === 'video' ? 'video_prompt' : 'image_prompt';
        const worldPrompt = {
            type,
            [promptKey]: {
                source: 'media_asset',
                media_asset_id: mediaAssetId
            }
        };

        if (type === 'image') {
            worldPrompt.is_pano = isPano;
        }

        if (textPrompt) {
            worldPrompt.text_prompt = textPrompt;
        }

        // Build request body, only include seed if it has a value
        const requestBody = {
            display_name: displayName,
            model,
            world_prompt: worldPrompt
        };

        if (seed !== null && seed !== undefined) {
            requestBody.seed = seed;
        }

        return this.request('/worlds:generate', {
            method: 'POST',
            body: JSON.stringify(requestBody)
        });
    }

    /**
     * Poll an operation until complete
     */
    async pollOperation(operationId, onProgress = null) {
        const maxAttempts = 120; // 10 minutes max
        const pollInterval = 5000; // 5 seconds

        for (let i = 0; i < maxAttempts; i++) {
            const operation = await this.request(`/operations/${operationId}`);

            if (onProgress) {
                onProgress({
                    attempt: i + 1,
                    maxAttempts,
                    status: operation.metadata?.progress?.status || 'PENDING',
                    description: operation.metadata?.progress?.description || 'Processing...'
                });
            }

            if (operation.done) {
                if (operation.error) {
                    throw new Error(operation.error.message || 'Generation failed');
                }
                return operation.response;
            }

            await new Promise(resolve => setTimeout(resolve, pollInterval));
        }

        throw new Error('Operation timed out');
    }

    /**
     * Get a world by ID
     */
    async getWorld(worldId) {
        return this.request(`/worlds/${worldId}`);
    }

    /**
     * Prepare a media asset upload
     */
    async prepareUpload(options) {
        const { fileName, kind, extension } = options;

        return this.request('/media-assets:prepare_upload', {
            method: 'POST',
            body: JSON.stringify({
                file_name: fileName,
                kind,
                extension
            })
        });
    }

    /**
     * Upload a file to the prepared URL
     */
    async uploadFile(uploadInfo, fileBuffer, contentType) {
        const response = await fetch(uploadInfo.upload_url, {
            method: uploadInfo.upload_method || 'PUT',
            headers: {
                'Content-Type': contentType,
                ...uploadInfo.required_headers
            },
            body: fileBuffer
        });

        if (!response.ok) {
            throw new Error(`Upload failed: ${response.status}`);
        }

        return true;
    }

    /**
     * Complete flow: upload image and generate world
     */
    async generateFromLocalImage(options) {
        const {
            filePath,
            fileName,
            fileBuffer,
            displayName,
            textPrompt,
            model,
            seed
        } = options;

        // Get file extension
        const extension = fileName.split('.').pop().toLowerCase();
        const contentType = {
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            png: 'image/png',
            webp: 'image/webp'
        }[extension] || 'image/jpeg';

        // Prepare upload
        const { media_asset, upload_info } = await this.prepareUpload({
            fileName,
            kind: 'image',
            extension
        });

        // API returns media_asset_id, not id
        const mediaAssetId = media_asset?.media_asset_id || media_asset?.id;

        // Upload file
        await this.uploadFile(upload_info, fileBuffer, contentType);

        // Generate world
        return this.generateFromMediaAsset({
            displayName,
            mediaAssetId,
            type: 'image',
            textPrompt,
            model,
            seed
        });
    }
}

export default WorldLabsService;
