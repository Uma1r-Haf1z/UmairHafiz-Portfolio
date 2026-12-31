import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Link previews need absolute addresses. Vercel tells the build which domain the project uses,
 * so the tags follow the site name without any editing. Set SITE_URL to override.
 */
function shareTags(): Plugin {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const url = process.env.SITE_URL?.replace(/\/$/, '') || (host ? `https://${host}` : '')
  return {
    name: 'share-tags',
    transformIndexHtml: () =>
      url
        ? [
            { tag: 'link', attrs: { rel: 'canonical', href: `${url}/` }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:url', content: `${url}/` }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:image', content: `${url}/og.jpg` }, injectTo: 'head' },
          ]
        : [],
  }
}

export default defineConfig({
  plugins: [react(), shareTags()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
