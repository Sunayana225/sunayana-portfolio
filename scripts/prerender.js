const puppeteer = require('puppeteer');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// List the routes you want prerendered. Update as needed.
const routes = ['/', '/portfolio', '/about', '/contact'];

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

(async () => {
  // Start a static file server to serve `dist`
  const server = spawn('npx', ['http-server', 'dist', '-p', '5000'], { shell: true, stdio: 'inherit' });

  // Wait a bit for the server to start
  await wait(1500);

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
  server.kill();
  console.log('Prerender complete.');
})();
