/**
 * UI Utility Functions
 * Modal handling, progress display, and UI state management
 */

// App state reference (passed from app.js)
let appState = null;

/**
 * Initialize UI with app state
 */
export function initUI(state) {
    appState = state;
    console.log('🎨 UI initialized');
}

/**
 * Show a modal by ID
 */
export function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('hidden');

        // Focus first input if exists
        const firstInput = modal.querySelector('input, textarea');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
    }
}

/**
 * Hide a modal by ID
 */
export function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('hidden');

        // Clear inputs
        modal.querySelectorAll('input, textarea').forEach(input => {
            if (input.type !== 'radio' && input.type !== 'checkbox') {
                input.value = '';
            }
        });

        // Reset image upload preview
        const preview = modal.querySelector('.upload-preview');
        const uploadZone = modal.querySelector('.upload-zone');
        if (preview) preview.classList.add('hidden');
        if (uploadZone) uploadZone.classList.remove('hidden');
    }
}

/**
 * Show generation progress overlay
 */
export function showProgress(message = 'Processing...') {
    const progress = document.getElementById('generation-progress');
    const statusEl = document.getElementById('progress-status');
    const textEl = progress?.querySelector('.progress-text');

    if (progress) {
        progress.classList.remove('hidden');
    }
    if (textEl) {
        textEl.textContent = message;
    }
    if (statusEl) {
        statusEl.textContent = 'Starting...';
    }
}

/**
 * Update progress status
 */
export function updateProgress(status, percent = null) {
    const statusEl = document.getElementById('progress-status');
    if (statusEl) {
        statusEl.textContent = status;
    }

    // Could also update a progress bar if we add one
    if (percent !== null) {
        // Update progress ring stroke-dashoffset if desired
    }
}

/**
 * Hide progress overlay
 */
export function hideProgress() {
    const progress = document.getElementById('generation-progress');
    if (progress) {
        progress.classList.add('hidden');
    }
}

/**
 * Show a toast notification
 */
export function showToast(message, type = 'info', duration = 3000) {
    // Create toast container if it doesn't exist
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = `
      position: fixed;
      bottom: 80px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    `;
        document.body.appendChild(container);
    }

    // Create toast
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.style.cssText = `
    padding: 12px 24px;
    background: rgba(18, 18, 26, 0.95);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    color: white;
    font-size: 14px;
    animation: toast-enter 0.3s ease;
    pointer-events: auto;
  `;

    // Icon based on type
    const icons = {
        info: 'ℹ️',
        success: '✅',
        warning: '⚠️',
        error: '❌'
    };

    toast.innerHTML = `${icons[type] || ''} ${message}`;
    container.appendChild(toast);

    // Remove after duration
    setTimeout(() => {
        toast.style.animation = 'toast-exit 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, duration);

    // Add animation styles if not present
    if (!document.getElementById('toast-styles')) {
        const style = document.createElement('style');
        style.id = 'toast-styles';
        style.textContent = `
      @keyframes toast-enter {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes toast-exit {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-20px); }
      }
    `;
        document.head.appendChild(style);
    }
}

/**
 * Confirm dialog
 */
export function confirm(message, title = 'Confirm') {
    return new Promise((resolve) => {
        // For now, use native confirm
        // Could be replaced with custom modal
        const result = window.confirm(`${title}\n\n${message}`);
        resolve(result);
    });
}

/**
 * Format date relative to now
 */
export function formatRelativeDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString();
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text, maxLength = 50) {
    if (!text || text.length <= maxLength) return text;
    return text.slice(0, maxLength - 3) + '...';
}
