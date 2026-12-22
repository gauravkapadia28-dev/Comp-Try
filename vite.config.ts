import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function walkFiles(dir: string, root: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, root));
    } else {
      results.push(path.relative(root, full).split(path.sep).join('/'));
    }
  }
  return results;
}

export default defineConfig(() => {
  return {
    // Relative paths let the same build run at a domain root or in a subfolder.
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Inject production asset list into dist/sw.js for reliable offline reload.
      {
        name: 'inject-sw-precache',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const swPath = path.join(distDir, 'sw.js');
          if (!fs.existsSync(swPath)) return;
          const assetsDir = path.join(distDir, 'assets');
          // AI Studio attachments (the PRD and review notes) aren't part of the app.
          fs.rmSync(path.join(assetsDir, 'aistudio'), {recursive: true, force: true});
          const assetUrls = walkFiles(assetsDir, distDir).filter(
            (u) => /\.(js|css|svg|png|woff2?|webmanifest)$/i.test(u)
          );
          const swSource = fs.readFileSync(swPath, 'utf-8');
          const marker = '/* __PRECACHE_ASSETS__ */ []';
          if (!swSource.includes(marker)) {
            throw new Error('sw.js is missing its precache marker');
          }
          const updated = swSource.replace(marker, JSON.stringify(assetUrls));
          fs.writeFileSync(swPath, updated, 'utf-8');
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
