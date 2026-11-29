import express, { Express } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { DatabaseAdapter } from './db-adapter';
import { initDatabase, SqliteDatabaseAdapter, getDatabaseAdapter } from './db';
import { createRouter } from './routes';

export function createApp(dbOrAdapter?: any): { app: Express; db: any } {
  const app = express();
  let adapter: DatabaseAdapter;
  let rawDb: any;

  if (dbOrAdapter && dbOrAdapter.kind === 'turso') {
    adapter = dbOrAdapter;
    rawDb = dbOrAdapter;
  } else if (dbOrAdapter && typeof dbOrAdapter.prepare === 'function') {
    rawDb = dbOrAdapter;
    adapter = new SqliteDatabaseAdapter(dbOrAdapter);
  } else if (process.env.TURSO_DATABASE_URL) {
    adapter = getDatabaseAdapter();
    rawDb = adapter;
  } else {
    rawDb = initDatabase(typeof dbOrAdapter === 'string' ? dbOrAdapter : undefined);
    adapter = new SqliteDatabaseAdapter(rawDb);
  }

  app.use(cors());
  app.use(express.json());

  // Mount API routes with adapter
  app.use('/api', createRouter(adapter));

  // Serve static client assets in production if dist/client exists
  const clientDist = path.join(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return { app, db: rawDb };
}

// Start server if executed directly
if (process.argv[1] && (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'))) {
  const PORT = parseInt(process.env.PORT || '8080', 10);
  const HOST = process.env.HOST || '0.0.0.0';
  const { app, db } = createApp();

  const dbKind = (db as any).kind || 'sqlite';
  app.listen(PORT, HOST, () => {
    console.log(`[VaniKirana Server] Running at http://${HOST}:${PORT} (Database: ${dbKind})`);
    console.log(`[VaniKirana Server] Health check: http://${HOST}:${PORT}/api/health`);
  });
}
