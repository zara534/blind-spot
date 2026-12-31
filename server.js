import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const NO_CACHE = 'no-store, no-cache, must-revalidate, proxy-revalidate';

app.get('/manifest.webmanifest', (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', NO_CACHE);
  res.sendFile(path.join(__dirname, 'manifest.webmanifest'));
});

app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', NO_CACHE);
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.use(
  '/icons',
  express.static(path.join(__dirname, 'icons'), {
    maxAge: '7d',
    fallthrough: false,
  })
);

app.use(
  express.static(__dirname, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', NO_CACHE);
      } else if (/\.(?:html|js|mjs|css)$/i.test(filePath)) {
        res.setHeader('Cache-Control', NO_CACHE);
      }
    },
  })
);

app.use('/icons', (_req, res) => {
  res.status(404).end();
});

app.get('*', (_req, res) => {
  res.setHeader('Cache-Control', NO_CACHE);
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
