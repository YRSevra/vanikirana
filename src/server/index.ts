import express, { Express } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { initDatabase } from './db';
import { createRouter } from './routes';

export function createApp(dbPath?: string): { app: Express; db: ReturnType<typeof initDatabase> } {
  const app = express();
  const db = initDatabase(dbPath);

  app.use(cors());
  app.use(express.json());

  // Mount API routes
  app.use('/api', createRouter(db));

  // Serve static client assets in production if dist/client exists
  const clientDist = path.join(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return { app, db };
}

// Start server if executed directly
if (process.argv[1] && (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'))) {
  const PORT = parseInt(process.env.PORT || '8080', 10);
  const { app } = createApp();

  app.listen(PORT, () => {
    console.log(`[VaniKirana Server] Running at http://localhost:${PORT}`);
    console.log(`[VaniKirana Server] Health check: http://localhost:${PORT}/api/health`);
  });
}
