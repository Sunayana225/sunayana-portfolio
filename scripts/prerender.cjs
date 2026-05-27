const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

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
  const { createServer } = await import('vite');
  const { StaticRouter } = await import('react-router-dom/server.js');
  const { HelmetProvider } = await import('react-helmet-async');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');

  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true },
    logLevel: 'error'
  });

  const [{ Layout }, { ThemeProvider }, { TooltipProvider }, { Toaster }, { SkipToContent }, { PageTransition }, { LoadingFallback }, { default: Home }, { default: Portfolio }, { default: ProjectDetail }, { default: About }, { default: Contact }, { default: NotFound }] = await Promise.all([
    vite.ssrLoadModule('/src/components/layout/Layout.tsx'),
    vite.ssrLoadModule('/src/components/providers/ThemeProvider.tsx'),
    vite.ssrLoadModule('/src/components/ui/tooltip.tsx'),
    vite.ssrLoadModule('/src/components/ui/toaster.tsx'),
    vite.ssrLoadModule('/src/components/ui/SkipToContent.tsx'),
    vite.ssrLoadModule('/src/components/ui/PageTransition.tsx'),
    vite.ssrLoadModule('/src/components/ui/LoadingFallback.tsx'),
    vite.ssrLoadModule('/src/pages/Index.tsx'),
    vite.ssrLoadModule('/src/pages/Portfolio.tsx'),
    vite.ssrLoadModule('/src/pages/ProjectDetail.tsx'),
    vite.ssrLoadModule('/src/pages/About.tsx'),
    vite.ssrLoadModule('/src/pages/Contact.tsx'),
    vite.ssrLoadModule('/src/pages/NotFound.tsx')
  ]);

  const pageMap = {
    '/': Home,
    '/portfolio': Portfolio,
    '/about': About,
    '/contact': Contact,
    '*': NotFound
  };

  const queryClient = new QueryClient();
  const shell = fs.readFileSync(path.resolve('dist/index.html'), 'utf8');

  function renderRoute(route) {
    const helmetContext = {};
    const Page = route.startsWith('/project/') ? ProjectDetail : (pageMap[route] || NotFound);

    const appHtml = renderToStaticMarkup(
      React.createElement(HelmetProvider, { context: helmetContext },
        React.createElement(QueryClientProvider, { client: queryClient },
          React.createElement(ThemeProvider, null,
            React.createElement(TooltipProvider, null,
              React.createElement(React.Fragment, null,
                React.createElement(Toaster, null),
                React.createElement(SkipToContent, null),
                React.createElement(StaticRouter, { location: route },
                  React.createElement(Layout, null,
                    React.createElement(PageTransition, null,
                      React.createElement(Page, null)
                    )
                  )
                )
              )
            )
          )
        )
      )
    );

    const helmet = helmetContext.helmet || {};
    const headParts = [
      helmet.title ? helmet.title.toString() : '',
      helmet.meta ? helmet.meta.toString() : '',
      helmet.link ? helmet.link.toString() : '',
      helmet.script ? helmet.script.toString() : ''
    ].filter(Boolean).join('\n');

    return shell
      .replace('</head>', `${headParts}\n</head>`)
      .replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
  }

  for (const route of routes) {
    const html = renderRoute(route);
    const outDir = path.resolve('dist', route === '/' ? '' : route.replace(/^\//, ''));
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'index.html');
    fs.writeFileSync(outPath, html, 'utf8');
    console.log('Prerendered:', route, '->', outPath);
  }

  await vite.close();
  console.log('Prerender complete.');
})();
