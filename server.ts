import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MYDOC_BASE_URL = (process.env.MYDOC_API_URL || process.env.VITE_MYDOC_API_URL || 'https://api.my-doc.kz/api').replace(/\/+$/, '');
const MYDOC_API_TOKEN =
  process.env.MYDOC_API_TOKEN ||
  process.env.VITE_MYDOC_API_TOKEN ||
  'test-hkt-4c3a-8f1e-5d7c-9a2b4e6fqwee';

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Same-origin proxy for MyDoc REST API v1.1 (bypasses browser CORS restrictions cleanly)
  app.all('/api/mydoc/*', async (req: Request, res: Response) => {
    try {
      const method = req.method.toUpperCase();
      if (!ALLOWED_METHODS.has(method)) {
        res.status(405).json({ IsSuccess: false, Error: 'Method not allowed', Data: null });
        return;
      }

      const rawSubpath = req.params[0] || '';
      // Sanitize subpath to prevent path traversal or external host redirection
      const cleanPath = rawSubpath.replace(/[^a-zA-Z0-9/_-]/g, '');
      if (!cleanPath || cleanPath.includes('..')) {
        res.status(400).json({ IsSuccess: false, Error: 'Invalid endpoint path', Data: null });
        return;
      }

      const qsIndex = req.originalUrl.indexOf('?');
      const querySuffix = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : '';
      const targetUrl = `${MYDOC_BASE_URL}/${cleanPath}${querySuffix}`;

      // Strictly forward Authorization token WITHOUT "Bearer " prefix per MyDoc API v1.1 spec
      const clientAuth = req.headers.authorization;
      const authToken =
        clientAuth && !clientAuth.toLowerCase().startsWith('bearer ')
          ? clientAuth
          : MYDOC_API_TOKEN;

      const headers: Record<string, string> = {
        Authorization: authToken,
        Accept: 'application/json',
      };

      const fetchOptions: RequestInit = {
        method,
        headers,
      };

      if (method !== 'GET' && method !== 'DELETE' && req.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        fetchOptions.body = JSON.stringify(req.body);
      }

      const upstream = await fetch(targetUrl, fetchOptions);
      const rawText = await upstream.text();

      res.status(upstream.status);
      const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
      res.setHeader('Content-Type', contentType);
      res.send(rawText);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upstream MyDoc API unreachable';
      res.status(502).json({
        IsSuccess: false,
        Error: message,
        Data: null,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MyDoc server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
