/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The built app's Content-Security-Policy: only its own files, plus map tiles from OSM France, plus (when this build
// has a backend) the one Supabase project, over HTTPS and its live-update WebSocket.
// It is added at build time only, because the dev server injects inline scripts and styles.
function csp(supabaseUrl: string): string {
  const backend = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(supabaseUrl) ? ' ' + supabaseUrl + ' ' + supabaseUrl.replace('https:', 'wss:') : '';
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: https://*.tile.openstreetmap.fr https://tiles.maps.eox.at", // map + satellite tiles; data: = Leaflet's blank tile
    "font-src 'self' data:", // the display font is embedded in the stylesheet (browsers refuse font files from file://)
    "connect-src 'self'" + backend,
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'none'",
    "object-src 'none'",
  ].join('; ');
}

// Browsers refuse ES-module scripts on pages opened from disk (file://). Building one classic script and
// dropping the module/crossorigin attributes lets dist/index.html work by double-click, on GitHub Pages,
// and inside a phone-app wrapper later.
function classicScriptAndCsp(CSP: string): Plugin {
  return {
    name: 'ghumo-classic-script-csp',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="' + CSP + '">')
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>')
        .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=');
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), classicScriptAndCsp(csp(loadEnv(mode, '.', 'VITE_SUPABASE_').VITE_SUPABASE_URL || ''))],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false, // one stylesheet file: an injected <style> tag would break the policy above
    // No data: URLs for images, so the policy above stays strict. Fonts are the exception: Chrome and Edge refuse font
    // files from pages opened from disk, so the one display font is embedded (allowed by font-src data:).
    assetsInlineLimit: (file) => /\.(ttf|woff2?)$/.test(file),
    rolldownOptions: {
      output: {
        format: 'iife',
        entryFileNames: 'assets/app.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/db/**/*.test.ts'], // tests/db: the database rules, on PGlite
    environment: 'node',
  },
}));
