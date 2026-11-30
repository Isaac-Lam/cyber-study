import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from './db.mjs';
import { enforceAdminPasswordEnv } from './security.mjs';
import { createRequestListener } from './routes/apiRouter.mjs';

/**
 * Create the Node HTTP server + SQLite database handle.
 * @param {{ dbPath?: string, distDir?: string }} [options]
 */
export function createAppServer(options = {}) {
  const { db, dbPath } = initDatabase(options.dbPath);
  const distDir = path.resolve(options.distDir || path.resolve(process.cwd(), 'dist'));
  const uploadsDir =
    dbPath === ':memory:'
      ? path.join(os.tmpdir(), 'gz-study-uploads')
      : path.join(path.dirname(dbPath), 'uploads');

  const listener = createRequestListener({ db, distDir, uploadsDir });
  const server = http.createServer((req, res) => {
    void listener(req, res);
  });

  return { server, db, dbPath };
}

const isMainEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainEntry) {
  enforceAdminPasswordEnv();

  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  const { server, db, dbPath } = createAppServer();

  server.listen(port, host, () => {
    console.log(
      `[gz-study] Server listening on http://${host}:${port} (SQLite: ${dbPath})`
    );
  });

  const shutdown = () => {
    server.close(() => {
      try {
        db.close();
      } catch {
        // Ignore already-closed DB
      }
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
