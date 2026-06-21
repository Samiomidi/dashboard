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
  resolve: {
    alias: [
      {
        find: /^\.\/services\/dashboardDataService$/,
        replacement: path.resolve(process.cwd(), 'src/services/dashboardDataServiceV2.ts'),
      },
      {
        find: /^\.\.\/services\/dashboardDataService$/,
        replacement: path.resolve(process.cwd(), 'src/services/dashboardDataServiceV2.ts'),
      },
      {
        find: /^\.\/AdminScreenSections$/,
        replacement: path.resolve(process.cwd(), 'src/screens/AdminScreenSections.ts'),
      },
      {
        find: /^\.\/components\/feedback\/BugReportModalRouteAware$/,
        replacement: path.resolve(process.cwd(), 'src/components/feedback/BugReportModalRouteAwareV3.tsx'),
      },
      {
        find: /^\.\.\/components\/feedback\/BugReportModalRouteAware$/,
        replacement: path.resolve(process.cwd(), 'src/components/feedback/BugReportModalRouteAwareV3.tsx'),
      },
    ],
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/exceljs')) {
            return 'excel-vendor';
          }
          if (id.includes('node_modules/chart.js')) {
            return 'chart-vendor';
          }
          if (
            id.includes('node_modules/react-multi-date-picker') ||
            id.includes('node_modules/react-date-object')
          ) {
            return 'date-vendor';
          }
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/react-dom')
          ) {
            return 'react-vendor';
          }
        },
      },
    },
  },
  plugins: [dashboardDataPlugin(), react(), tailwindcss()],
});
