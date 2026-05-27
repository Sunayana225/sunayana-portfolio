const puppeteer = require('puppeteer');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Start with the top-level routes. Project detail routes will be discovered from src/data/projects.ts
const routes = ['/', '/portfolio', '/about', '/contact'];

// Auto-discover project slugs from src/data/projects.ts to append /project/:slug routes
try {
  const projectsFile = path.resolve(__dirname, '../src/data/projects.ts');
  const content = fs.readFileSync(projectsFile, 'utf8');
  const slugRe = /slug:\s*'([^']+)'/g;
  const slugs = new Set();
  let m;
  while ((m = slugRe.exec(content)) !== null) {
    slugs.add(m[1]);
  }

  for (const s of slugs) {
    routes.push(`/project/${s}`);
  }
  console.log('Auto-discovered routes:', routes.length, 'routes (including', slugs.size, 'projects)');
} catch (err) {
  console.warn('Could not auto-discover project slugs:', err.message);
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html': return 'text/html; charset=utf-8';
    case '.js': return 'application/javascript; charset=utf-8';
    case '.mjs': return 'application/javascript; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.svg': return 'image/svg+xml';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.webp': return 'image/webp';
    case '.ico': return 'image/x-icon';
    case '.txt': return 'text/plain; charset=utf-8';
    default: return 'application/octet-stream';
  }
}

async function launchBrowser() {
  if (process.env.VERCEL) {
    const chromium = (await import('@sparticuz/chromium')).default;
    const puppeteerCore = await import('puppeteer-core');

    return puppeteerCore.default.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });
  }

  return puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
}

(async () => {
  // Start a tiny static server with SPA fallback so route URLs return the app shell.
  const port = 5000;
  let server = null;
  let startedByUs = false;

  async function isPortFree(p) {
    return new Promise((resolve) => {
      const tester = http
        .createServer()
        .once('error', (err) => resolve(err.code !== 'EADDRINUSE'))
        .once('listening', () => {
          tester.close();
          resolve(true);
        })
        .listen(p);
    });
  }

  if (await isPortFree(port)) {
    const distDir = path.resolve('dist');
    server = http.createServer((req, res) => {
      const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = requestPath.replace(/^\//, '');
      const candidatePath = path.join(distDir, safePath);
      const resolvedPath = (() => {
        try {
          const stat = fs.existsSync(candidatePath) ? fs.statSync(candidatePath) : null;
          if (stat && stat.isFile()) return candidatePath;
          if (stat && stat.isDirectory()) {
            const indexPath = path.join(candidatePath, 'index.html');
            if (fs.existsSync(indexPath)) return indexPath;
          }
        } catch {
          // fall through to index.html
        }
        if (path.extname(candidatePath)) {
          return path.join(distDir, 'index.html');
        }
        return path.join(distDir, safePath, 'index.html');
      })();

      const filePath = fs.existsSync(resolvedPath) ? resolvedPath : path.join(distDir, 'index.html');
      try {
        const data = fs.readFileSync(filePath);
        res.statusCode = 200;
        res.setHeader('Content-Type', getContentType(filePath));
        res.end(data);
      } catch (error) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(`Failed to read ${filePath}: ${error.message}`);
      }
    });
    server.listen(port);
    startedByUs = true;
    await wait(500);
  } else {
    console.log(`Port ${port} is already in use - assuming a server is running.`);
  }

  const browser = await launchBrowser();
  const page = await browser.newPage();

  for (const route of routes) {
    const url = `http://localhost:5000${route}`;
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    } catch (err) {
      console.error('Failed to load', url, err.message);
    }

    const html = await page.content();

    const outDir = path.resolve('dist', route === '/' ? '' : route.replace(/^\//, ''));
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'index.html');
    fs.writeFileSync(outPath, html, 'utf8');
    console.log('Prerendered:', route, '->', outPath);
  }

  await browser.close();
  if (server && startedByUs) {
    server.close();
  }
  console.log('Prerender complete.');
})();
