/**
 * Three.js Scene Manager
 * Handles scene setup, rendering, and Gaussian splat loading
 */

import * as THREE from 'three';

// Import SplatMesh - will be initialized asynchronously
let SplatMesh = null;
let sparkInitialized = false;

// Dynamically import and initialize Spark.js
async function initializeSpark() {
    if (sparkInitialized) return;
    try {
        const sparkModule = await import('@sparkjsdev/spark');
        SplatMesh = sparkModule.SplatMesh;
        sparkInitialized = true;
        console.log('Spark.js initialized successfully');
    } catch (error) {
        console.error('Failed to initialize Spark.js:', error);
        throw error;
    }
}

// Scene components
let scene, camera, renderer, container;
let currentSplat = null;
let animationId = null;

// Lighting
let ambientLight, directionalLight;

/**
 * Initialize the Three.js scene
 */
export async function initScene(containerElement) {
    container = containerElement;

    // Initialize Spark.js for Gaussian splats
    await initializeSpark();

    // Create scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050508);

    // Create camera
    camera = new THREE.PerspectiveCamera(
        75,
        container.clientWidth / container.clientHeight,
        0.1,
        1000
    );
    camera.position.set(0, 1.6, 0); // Eye height

    // Create renderer with WebGL2
    renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);

    // Add lighting
    ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    scene.add(directionalLight);

    // Add a subtle ground grid for orientation (will be hidden when splat loads)
    const gridHelper = new THREE.GridHelper(50, 50, 0x222233, 0x111122);
    gridHelper.name = 'ground-grid';
    scene.add(gridHelper);

    // Handle resize
    window.addEventListener('resize', handleResize);

    // Start render loop
    startRenderLoop();

    console.log('🎬 Scene initialized');
    return { scene, camera, renderer };
}

/**
 * Handle window resize
 */
function handleResize() {
    if (!container || !camera || !renderer) return;

    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

/**
 * Render loop
 */
function startRenderLoop() {
    function animate() {
        animationId = requestAnimationFrame(animate);

        // Update splat sorting if needed
        if (currentSplat) {
            // Spark.js handles sorting internally
        }

        renderer.render(scene, camera);
    }

    animate();
}

/**
 * Stop render loop
 */
export function stopRenderLoop() {
    if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
}

/**
 * Load a Gaussian splat world from URL
 */
export async function loadSplatWorld(splatUrl, position = { x: 0, y: 0, z: 0 }) {
    console.log('Loading splat from:', splatUrl);

    // Ensure Spark.js is initialized
    if (!sparkInitialized || !SplatMesh) {
        console.log('Spark.js not ready, initializing...');
        await initializeSpark();
    }

    if (!SplatMesh) {
        throw new Error('Spark.js SplatMesh not available. Check that @sparkjsdev/spark is installed correctly.');
    }

    // Remove existing splat
    if (currentSplat) {
        scene.remove(currentSplat);
        currentSplat.dispose?.();
        currentSplat = null;
    }

    try {
        // Create new SplatMesh
        currentSplat = new SplatMesh({ url: splatUrl });

        // Position and orient (flip 180° on X axis to correct World Labs orientation)
        currentSplat.position.set(position.x, position.y, position.z);
        currentSplat.rotation.x = Math.PI;

        // Add to scene
        scene.add(currentSplat);

        // Hide ground grid
        const grid = scene.getObjectByName('ground-grid');
        if (grid) grid.visible = false;

        // Reset camera position
        camera.position.set(0, 1.6, 0);
        camera.lookAt(0, 1.6, -5);

        console.log('✨ Splat loaded successfully');
        return currentSplat;

    } catch (error) {
        console.error('Failed to load splat:', error);
        throw error;
    }
}

/**
 * Add a splat chunk at a specific position (for world expansion)
 */
export async function addSplatChunk(splatUrl, position, id) {
    // Ensure Spark.js is initialized
    if (!sparkInitialized || !SplatMesh) {
        console.log('Spark.js not ready, initializing...');
        await initializeSpark();
    }

    if (!SplatMesh) {
        throw new Error('Spark.js SplatMesh not available. Check that @sparkjsdev/spark is installed correctly.');
    }

    try {
        const chunk = new SplatMesh({ url: splatUrl });
        chunk.position.set(position.x, position.y, position.z);
        chunk.rotation.x = Math.PI; // Flip 180° on X axis to correct World Labs orientation
        chunk.userData.chunkId = id;
        scene.add(chunk);
        return chunk;
    } catch (error) {
        console.error('Failed to add chunk:', error);
        throw error;
    }
}

/**
 * Remove a splat chunk by ID
 */
export function removeSplatChunk(id) {
    const chunk = scene.children.find(c => c.userData.chunkId === id);
    if (chunk) {
        scene.remove(chunk);
        chunk.dispose?.();
        return true;
    }
    return false;
}

/**
 * Load a collider mesh for physics
 */
export async function loadColliderMesh(colliderUrl) {
    // Collider meshes are GLB files
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js').catch(() => {
        console.warn('GLTFLoader not available, skipping collider');
        return { GLTFLoader: null };
    });

    if (!GLTFLoader) return null;

    return new Promise((resolve, reject) => {
        const loader = new GLTFLoader();
        loader.load(
            colliderUrl,
            (gltf) => {
                const collider = gltf.scene;
                collider.name = 'world-collider';
                collider.visible = false; // Invisible collider
                scene.add(collider);
                resolve(collider);
            },
            undefined,
            reject
        );
    });
}

/**
 * Get the ground height at a position using raycasting
 */
export function getGroundHeight(x, z) {
    const raycaster = new THREE.Raycaster();
    const origin = new THREE.Vector3(x, 100, z);
    const direction = new THREE.Vector3(0, -1, 0);

    raycaster.set(origin, direction);

    // Find collider mesh
    const collider = scene.getObjectByName('world-collider');
    if (!collider) return 0;

    const intersects = raycaster.intersectObject(collider, true);
    if (intersects.length > 0) {
        return intersects[0].point.y;
    }

    return 0;
}

/**
 * Check if position is at world boundary (splat density drops)
 */
export function isAtBoundary(position) {
    // This is a placeholder - actual implementation would check
    // splat density or use predefined boundary markers
    const boundaryDistance = 20; // Approximate boundary distance
    const distance = Math.sqrt(position.x ** 2 + position.z ** 2);
    return distance > boundaryDistance;
}

// Getters
export function getScene() { return scene; }
export function getCamera() { return camera; }
export function getRenderer() { return renderer; }
export function getCurrentSplat() { return currentSplat; }
