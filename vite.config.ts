import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localWorkSaverPlugin(): Plugin {
  return {
    name: 'local-work-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__local_api/save-work', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          try {
            const payload = JSON.parse(body);
            const workId = String(payload?.workId ?? '');
            const model = payload?.model;
            const tileCount = Number(payload?.tileCount ?? 0);

            if (!/^[a-zA-Z0-9_-]+$/.test(workId) || !model || typeof model !== 'object') {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: 'Invalid workId or model payload' }));
              return;
            }

            const root = process.cwd();
            const workDir = path.join(root, 'public', 'data', 'works', workId);
            fs.mkdirSync(workDir, { recursive: true });
            const modelPath = path.join(workDir, 'model.json');
            fs.writeFileSync(modelPath, JSON.stringify(model, null, 2) + '\n', 'utf-8');

            // Also keep tileCount in public/data/index.json in sync
            const indexPath = path.join(root, 'public', 'data', 'index.json');
            if (fs.existsSync(indexPath) && tileCount > 0) {
              const idxData = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
              if (Array.isArray(idxData.works)) {
                for (const w of idxData.works) {
                  if (w.id === workId) {
                    w.tileCount = tileCount;
                  }
                }
                fs.writeFileSync(indexPath, JSON.stringify(idxData, null, 2) + '\n', 'utf-8');
              }
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, savedPath: `public/data/works/${workId}/model.json` }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : 'Save failed',
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), localWorkSaverPlugin()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
});
