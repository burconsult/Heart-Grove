import { defineConfig } from 'vite';
function normalizeId(id: string): string {
  return id.replace(/\\/g, '/');
}

// Only pass a boolean to the game. Credentials belong to the serverless
// counters, which are independent of Vercel Web Analytics.
const countersEnabled = Boolean(
  (process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL) &&
  (process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN),
);

export default defineConfig({
  define: {
    'import.meta.env.HEART_GROVE_COUNTERS': JSON.stringify(countersEnabled),
  },
  plugins: [{
    name: 'heart-grove-share-links',
    transformIndexHtml(_html, context) {
      // Public cards always point to production, including on a branch preview.
      const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
      const origin = domain && /^[a-z0-9.-]+$/i.test(domain) ? 'https://' + domain : '';
      const url = origin + (context.path === '/credits.html' ? '/credits.html' : '/');
      const image = origin + '/ui/heart-grove-share.jpg';
      return [
        { tag: 'meta', attrs: { property: 'og:image', content: image } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: image } },
        ...(origin ? [
          { tag: 'link', attrs: { rel: 'canonical', href: url } },
          { tag: 'meta', attrs: { property: 'og:url', content: url } },
        ] : []),
      ];
    },
  }],
  server: {
    host: '127.0.0.1',
  },
  build: {
    rolldownOptions: {
      input: ['index.html', 'credits.html'],
      preserveEntrySignatures: 'allow-extension',
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'vendor-three-addons',
              priority: 100,
              entriesAware: true,
              test(id) {
                const normalizedId = normalizeId(id);
                return (
                  normalizedId.includes('/node_modules/three/examples/jsm/') ||
                  normalizedId.includes('/node_modules/three/addons/')
                );
              },
            },
            {
              name: 'vendor-three-core',
              priority: 90,
              entriesAware: true,
              maxSize: 300000,
              test(id) {
                const normalizedId = normalizeId(id);
                return normalizedId.includes('/node_modules/three/');
              },
            },
            {
              name: 'vendor-effects',
              priority: 80,
              entriesAware: true,
              test(id) {
                const normalizedId = normalizeId(id);
                return (
                  normalizedId.includes('/node_modules/postprocessing/') ||
                  normalizedId.includes('/node_modules/@pmndrs/')
                );
              },
            },
            {
              name: 'live-assets',
              priority: 60,
              entriesAware: true,
              maxSize: 260000,
              test(id) {
                return normalizeId(id).includes('/src/assets/');
              },
            },
            {
              name: 'world-data',
              priority: 50,
              entriesAware: true,
              test(id) {
                return normalizeId(id).includes('/src/content/');
              },
            },
            {
              name: 'valley-runtime',
              priority: 40,
              entriesAware: true,
              test(id) {
                const normalizedId = normalizeId(id);
                return (
                  normalizedId.includes('/src/render/SceneFactory.ts') ||
                  normalizedId.includes('/src/render/regions/')
                );
              },
            },
          ],
        },
      },
    },
  },
});
