/**
 * Controls Manager
 * Handles first-person walking and orbit/fly controls
 */

import * as THREE from 'three';
import { getCamera, getRenderer, getGroundHeight } from '../scene.js';

// Control state
let currentMode = 'walk';
let controls = null;
let orbitControls = null;
let isPointerLocked = false;

// Movement state
const moveState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    sprint: false
};

// Settings
const WALK_SPEED = 5;
const SPRINT_SPEED = 10;
const FLY_SPEED = 15;
const MOUSE_SENSITIVITY = 0.002;
const EYE_HEIGHT = 1.6;

// Euler for mouse look
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const direction = new THREE.Vector3();
const velocity = new THREE.Vector3();

// Clock for delta time
const clock = new THREE.Clock();

// Update callbacks for external systems (portal/boundary checking)
const updateCallbacks = [];

/**
 * Initialize first-person controls
 */
export function initFirstPersonControls() {
    const camera = getCamera();
    const renderer = getRenderer();

    if (!camera || !renderer) return;

    // Pointer lock
    const canvas = renderer.domElement;

    canvas.addEventListener('click', () => {
        // Request pointer lock in both walk and fly modes
        canvas.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
        isPointerLocked = document.pointerLockElement === canvas;
        document.body.classList.toggle('pointer-lock', isPointerLocked);
    });

    // Mouse look
    document.addEventListener('mousemove', handleMouseMove);

    // Keyboard
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    // Start update loop
    requestAnimationFrame(updateControls);

    console.log('🎮 First-person controls initialized');
}

/**
 * Initialize orbit/fly controls
 */
export function initOrbitControls() {
    // We'll use manual fly controls instead of OrbitControls
    // for more consistent behavior
    console.log('🚀 Fly controls initialized');
}

/**
 * Handle mouse movement for look
 */
function handleMouseMove(event) {
    if (!isPointerLocked) return;

    const camera = getCamera();
    if (!camera) return;

    const movementX = event.movementX || 0;
    const movementY = event.movementY || 0;

    euler.setFromQuaternion(camera.quaternion);

    euler.y -= movementX * MOUSE_SENSITIVITY;
    euler.x -= movementY * MOUSE_SENSITIVITY;

    // Clamp vertical look
    euler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, euler.x));

    camera.quaternion.setFromEuler(euler);
}

/**
 * Handle key down
 */
function handleKeyDown(event) {
    // Ignore if typing in input
    if (event.target.matches('input, textarea')) return;

    switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
            moveState.forward = true;
            break;
        case 'KeyS':
        case 'ArrowDown':
            moveState.backward = true;
            break;
        case 'KeyA':
        case 'ArrowLeft':
            moveState.left = true;
            break;
        case 'KeyD':
        case 'ArrowRight':
            moveState.right = true;
            break;
        case 'ShiftLeft':
        case 'ShiftRight':
            moveState.sprint = true;
            break;
        case 'KeyQ':
            moveState.up = true;
            break;
        case 'KeyE':
            moveState.down = true;
            break;
        case 'Space':
            moveState.up = true;
            break;
        case 'ControlLeft':
        case 'ControlRight':
            moveState.down = true;
            break;
    }
}

/**
 * Handle key up
 */
function handleKeyUp(event) {
    switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
            moveState.forward = false;
            break;
        case 'KeyS':
        case 'ArrowDown':
            moveState.backward = false;
            break;
        case 'KeyA':
        case 'ArrowLeft':
            moveState.left = false;
            break;
        case 'KeyD':
        case 'ArrowRight':
            moveState.right = false;
            break;
        case 'ShiftLeft':
        case 'ShiftRight':
            moveState.sprint = false;
            break;
        case 'KeyQ':
            moveState.up = false;
            break;
        case 'KeyE':
            moveState.down = false;
            break;
        case 'Space':
            moveState.up = false;
            break;
        case 'ControlLeft':
        case 'ControlRight':
            moveState.down = false;
            break;
    }
}

// Debug flag - set to true to see mode logs (will spam console)
let lastLoggedMode = null;

/**
 * Update controls each frame
 */
function updateControls() {
    requestAnimationFrame(updateControls);

    const camera = getCamera();
    if (!camera) return;

    const delta = clock.getDelta();

    // Log mode changes
    if (currentMode !== lastLoggedMode) {
        console.log(`Controls update loop: mode changed to ${currentMode}`);
        lastLoggedMode = currentMode;
    }

    if (currentMode === 'walk') {
        updateWalkControls(camera, delta);
    } else {
        updateFlyControls(camera, delta);
    }

    // Call registered update callbacks with camera position
    for (const callback of updateCallbacks) {
        callback(camera.position, delta);
    }
}

/**
 * Update walking controls
 */
function updateWalkControls(camera, delta) {
    if (!isPointerLocked) return;

    const speed = moveState.sprint ? SPRINT_SPEED : WALK_SPEED;

    // Get forward/right vectors (horizontal only for walking)
    direction.set(0, 0, 0);

    const forward = new THREE.Vector3(0, 0, -1);
    forward.applyQuaternion(camera.quaternion);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3(1, 0, 0);
    right.applyQuaternion(camera.quaternion);
    right.y = 0;
    right.normalize();

    const up = new THREE.Vector3(0, 1, 0);

    if (moveState.forward) direction.add(forward);
    if (moveState.backward) direction.sub(forward);
    if (moveState.left) direction.sub(right);
    if (moveState.right) direction.add(right);
    if (moveState.up) direction.add(up);
    if (moveState.down) direction.sub(up);

    direction.normalize();

    // Apply movement
    velocity.copy(direction).multiplyScalar(speed * delta);
    camera.position.add(velocity);

    // Only apply ground collision if not manually moving vertically
    if (!moveState.up && !moveState.down) {
        const groundHeight = getGroundHeight(camera.position.x, camera.position.z);
        // Only snap to ground if we're close to it
        if (Math.abs(camera.position.y - (groundHeight + EYE_HEIGHT)) < 0.5) {
            camera.position.y = groundHeight + EYE_HEIGHT;
        }
    }
}

/**
 * Update fly controls
 */
function updateFlyControls(camera, delta) {
    if (!isPointerLocked) {
        return;
    }

    const speed = moveState.sprint ? FLY_SPEED * 2 : FLY_SPEED;

    // Get direction vectors
    direction.set(0, 0, 0);

    const forward = new THREE.Vector3(0, 0, -1);
    forward.applyQuaternion(camera.quaternion);

    const right = new THREE.Vector3(1, 0, 0);
    right.applyQuaternion(camera.quaternion);

    const up = new THREE.Vector3(0, 1, 0);

    if (moveState.forward) direction.add(forward);
    if (moveState.backward) direction.sub(forward);
    if (moveState.left) direction.sub(right);
    if (moveState.right) direction.add(right);
    if (moveState.up) direction.add(up);
    if (moveState.down) direction.sub(up);

    direction.normalize();

    // Apply movement
    velocity.copy(direction).multiplyScalar(speed * delta);
    camera.position.add(velocity);
}

/**
 * Switch control mode
 */
export function switchControlMode(mode) {
    console.log(`switchControlMode called with: ${mode}, previous mode: ${currentMode}`);
    currentMode = mode;

    // Release pointer lock when switching (user can re-lock by clicking)
    if (document.pointerLockElement) {
        document.exitPointerLock();
    }

    console.log(`Switched to ${mode} mode, currentMode is now: ${currentMode}`);
}

/**
 * Get current control mode
 */
export function getCurrentMode() {
    return currentMode;
}

/**
 * Check if pointer is locked
 */
export function isLocked() {
    return isPointerLocked;
}

/**
 * Register a callback for each frame update
 * Callback receives (position, delta)
 */
export function onUpdate(callback) {
    updateCallbacks.push(callback);
}

/**
 * Remove an update callback
 */
export function offUpdate(callback) {
    const index = updateCallbacks.indexOf(callback);
    if (index > -1) {
        updateCallbacks.splice(index, 1);
    }
}

/**
 * Get current camera position
 */
export function getCameraPosition() {
    const camera = getCamera();
    return camera ? camera.position.clone() : new THREE.Vector3();
}
