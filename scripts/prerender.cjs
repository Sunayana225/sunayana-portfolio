const puppeteer = require('puppeteer');
const { spawn } = require('child_process');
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

(async () => {
  // Start a static file server to serve `dist` on port 5000, unless already in use.
  const port = 5000;
  let server = null;
  const net = require('net');

  async function isPortFree(p) {
    return new Promise((resolve) => {
      const tester = net.createServer()
        .once('error', (err) => {
          if (err.code === 'EADDRINUSE') resolve(false);
          else resolve(false);
        })
        .once('listening', () => {
          tester.close();
          resolve(true);
        })
        .listen(p);
    });
  }

  const free = await isPortFree(port);
  let startedByUs = false;
  if (free) {
    server = spawn('npx', ['http-server', 'dist', '-p', String(port)], { shell: true, stdio: 'inherit' });
    startedByUs = true;
    // Wait a bit for the server to start
    await wait(1500);
  } else {
    console.log(`Port ${port} is already in use - assuming a server is running.`);
  }

  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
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
    server.kill();
  }
  console.log('Prerender complete.');
})();
