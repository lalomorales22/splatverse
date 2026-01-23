import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
    root: 'src',
    base: './',
    build: {
        outDir: '../dist',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: resolve(__dirname, 'src/index.html'),
                editor: resolve(__dirname, 'src/editor.html')
            }
        }
    },
    server: {
        port: 5173,
        strictPort: true,
        headers: {
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Embedder-Policy': 'require-corp'
        },
        // Fix 431 Request Header Fields Too Large error
        hmr: {
            protocol: 'ws',
            host: 'localhost'
        }
    },
    optimizeDeps: {
        exclude: ['@sparkjsdev/spark'],
        include: ['three']
    },
    assetsInclude: ['**/*.wasm'],
    plugins: [
        {
            name: 'wasm-mime-type',
            configureServer(server) {
                server.middlewares.use((req, res, next) => {
                    if (req.url?.endsWith('.wasm')) {
                        res.setHeader('Content-Type', 'application/wasm');
                    }
                    next();
                });
            }
        }
    ]
});
