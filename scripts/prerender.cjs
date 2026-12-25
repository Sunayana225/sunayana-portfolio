const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

async function main() {
  const { createServer } = await import('vite');
  const { StaticRouter } = await import('react-router-dom/server.js');
  const { Routes, Route } = await import('react-router-dom');
  const { HelmetProvider } = await import('react-helmet-async');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');

  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true },
    logLevel: 'error'
  });

  const [
    { Layout },
    { ThemeProvider },
    { TooltipProvider },
    { Toaster },
    { SkipToContent },
    { PageTransition },
    { default: Home },
    { default: Portfolio },
    { default: ProjectDetail },
    { default: About },
    { default: Contact },
    { default: NotFound },
    { projects },
    { getSiteUrl }
  ] = await Promise.all([
    vite.ssrLoadModule('/src/components/layout/Layout.tsx'),
    vite.ssrLoadModule('/src/components/providers/ThemeProvider.tsx'),
    vite.ssrLoadModule('/src/components/ui/tooltip.tsx'),
    vite.ssrLoadModule('/src/components/ui/toaster.tsx'),
    vite.ssrLoadModule('/src/components/ui/SkipToContent.tsx'),
    vite.ssrLoadModule('/src/components/ui/PageTransition.tsx'),
    vite.ssrLoadModule('/src/pages/Index.tsx'),
    vite.ssrLoadModule('/src/pages/Portfolio.tsx'),
    vite.ssrLoadModule('/src/pages/ProjectDetail.tsx'),
    vite.ssrLoadModule('/src/pages/About.tsx'),
    vite.ssrLoadModule('/src/pages/Contact.tsx'),
    vite.ssrLoadModule('/src/pages/NotFound.tsx'),
    vite.ssrLoadModule('/src/data/projects.ts'),
    vite.ssrLoadModule('/src/lib/siteUrl.ts')
  ]);

  const pageMap = {
    '/': Home,
    '/portfolio': Portfolio,
    '/about': About,
    '/contact': Contact
  };

  const routes = [
    '/',
    '/portfolio',
    '/about',
    '/contact',
    ...projects.map((project) => `/project/${project.slug}`)
  ];

  console.log(`Prerendering ${routes.length} routes (${projects.length} projects)`);

  const queryClient = new QueryClient();
  const shell = fs.readFileSync(path.resolve('dist/index.html'), 'utf8')
    .replace(/[ \t]*<!-- seo-defaults:start -->[\s\S]*?<!-- seo-defaults:end -->[ \t]*\n?/, '');

  function renderRoute(route) {
    const helmetContext = {};
    const isProjectRoute = route.startsWith('/project/');
    const Page = isProjectRoute ? ProjectDetail : pageMap[route] || NotFound;
    const matchPath = isProjectRoute ? '/project/:slug' : route === '/' ? '/' : '*';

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
                      React.createElement(Routes, null,
                        React.createElement(Route, { path: matchPath, element: React.createElement(Page) })
                      )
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

  function validateRoute(route, html) {
    const problems = [];
    if (/<title[^>]*><\/title>/.test(html) || !/<title[^>]*>[^<]+<\/title>/.test(html)) {
      problems.push('missing <title>');
    }
    if (!/<link[^>]*rel="canonical"[^>]*href="https:\/\//.test(html)) {
      problems.push('missing absolute canonical');
    }
    if (!/<h1[\s>]/.test(html)) {
      problems.push('missing <h1>');
    }
    if (/<title[^>]*>[^<]*Page Not Found/.test(html)) {
      problems.push('rendered the 404 page for a valid route');
    }
    if (problems.length) {
      throw new Error(`Prerender check failed for ${route}: ${problems.join(', ')}`);
    }
  }

  for (const route of routes) {
    const html = renderRoute(route);
    validateRoute(route, html);
    const outDir = path.resolve('dist', route === '/' ? '' : route.replace(/^\//, ''));
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'index.html');
    fs.writeFileSync(outPath, html, 'utf8');
  }
  console.log(`Prerendered ${routes.length} routes.`);

  const notFoundHtml = renderRoute('/404');
  fs.writeFileSync(path.resolve('dist/404.html'), notFoundHtml, 'utf8');

  const baseUrl = getSiteUrl();
  const sitemapEntries = routes
    .map((route) => `  <url>\n    <loc>${baseUrl}${route}</loc>\n  </url>`)
    .join('\n');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`;
  fs.writeFileSync(path.resolve('dist/sitemap.xml'), sitemap, 'utf8');
  console.log('Wrote dist/sitemap.xml, dist/404.html');

  await vite.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
