import fs from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function dashboardDataPlugin() {
  const privateDataPath = path.resolve(process.cwd(), 'src/data/dashboard.private.json');
  const publicDataPath = path.resolve(process.cwd(), 'src/data/dashboard.public.json');

  async function resolveReadableDataPath() {
    try {
      await fs.access(privateDataPath);
      return privateDataPath;
    } catch {
      return publicDataPath;
    }
  }

  return {
    name: 'dashboard-data-api',
    configureServer(server) {
      server.middlewares.use('/api/dashboard-data', async (req, res) => {
        try {
          if (req.method === 'GET') {
            const dataPath = await resolveReadableDataPath();
            const content = await fs.readFile(dataPath, 'utf8');
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(content);
            return;
          }

          if (req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => {
              body += chunk;
            });
            req.on('end', async () => {
              const parsed = JSON.parse(body);
              await fs.writeFile(privateDataPath, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true }));
            });
            return;
          }

          res.statusCode = 405;
          res.end('Method not allowed');
        } catch (error) {
          res.statusCode = 500;
          res.end(error instanceof Error ? error.message : 'Unknown error');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [dashboardDataPlugin(), react(), tailwindcss()],
});
