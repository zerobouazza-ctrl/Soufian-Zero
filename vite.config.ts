import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const DEFAULT_ADSENSE_CLIENT_ID = 'ca-pub-1362695218184173';
const ADSENSE_ID_PATTERN = /^ca-pub-\d{10,20}$/;

function googleAdSenseAndBuildMetaPlugin(clientId: string, buildId: string): Plugin {
  const cleanId = clientId.trim();
  const isValid = ADSENSE_ID_PATTERN.test(cleanId);
  return {
    name: 'parchisi-google-adsense-and-build-meta',
    transformIndexHtml(html) {
      let nextHtml = html;
      const extraTags: Array<{
        tag: string;
        attrs: Record<string, string | boolean>;
        injectTo: 'head';
      }> = [
        {
          tag: 'meta',
          attrs: {
            name: 'app-build-version',
            content: buildId,
          },
          injectTo: 'head',
        },
      ];

      if (isValid) {
        const hasScript = nextHtml.includes('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js');
        if (hasScript) {
          if (cleanId !== DEFAULT_ADSENSE_CLIENT_ID) {
            nextHtml = nextHtml.replaceAll(DEFAULT_ADSENSE_CLIENT_ID, cleanId);
          }
        } else {
          extraTags.push(
            {
              tag: 'meta',
              attrs: {
                name: 'google-adsense-account',
                content: cleanId,
              },
              injectTo: 'head',
            },
            {
              tag: 'script',
              attrs: {
                async: true,
                src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cleanId)}`,
                crossorigin: 'anonymous',
              },
              injectTo: 'head',
            }
          );
        }
      }

      return {
        html: nextHtml,
        tags: extraTags,
      };
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const rawAdSenseId =
    env.VITE_ADSENSE_CLIENT_ID !== undefined
      ? env.VITE_ADSENSE_CLIENT_ID
      : process.env.VITE_ADSENSE_CLIENT_ID !== undefined
      ? process.env.VITE_ADSENSE_CLIENT_ID
      : DEFAULT_ADSENSE_CLIENT_ID;

  // Deterministic fresh build identifier per production bundle for APK & WebView cache busting
  const buildId =
    env.VITE_APP_BUILD_ID ||
    process.env.VITE_APP_BUILD_ID ||
    `chamali-${Date.now().toString(36)}`;

  return {
    // Relative base ensures built bundles work seamlessly on web hosting AND Android WebView / Capacitor APKs
    base: './',
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },
    plugins: [react(), tailwindcss(), googleAdSenseAndBuildMetaPlugin(rawAdSenseId, buildId)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
    server: {
      hmr: false as const,
      ws: false as const,
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
