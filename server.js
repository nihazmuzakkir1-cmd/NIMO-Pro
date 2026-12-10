import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {mountApiRoutes} from './backend/app.js';

const PORT = Number(process.env.PORT) || 3000;

async function main() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '128kb'}));

  await mountApiRoutes(app);

  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        ok: true,
        service: 'NIMO FF PANEL Backend API',
        health: '/api/health',
      });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NIMO FF PANEL production server listening on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start production server:', err);
  process.exit(1);
});
