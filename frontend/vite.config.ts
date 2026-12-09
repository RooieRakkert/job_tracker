import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Pre-bundle the lazily loaded Study page's deps, so its first visit doesn't trigger a
  // dependency re-optimization and full page reload in dev (also keeps E2E runs stable).
  optimizeDeps: {
    include: ['react-markdown', 'remark-gfm', 'remark-math', 'rehype-katex', 'rehype-slug', 'rehype-highlight'],
  },
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? 8000}` },
  },
})
