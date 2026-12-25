const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const SITE_NAME = 'Sunayana Yakkala';
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function decodeEntities(value) {
  return String(value)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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

  const baseUrl = getSiteUrl();

  function validateProjectData() {
    const problems = [];
    const seenSlugs = new Set();
    for (const project of projects) {
      const label = project.slug || '(missing slug)';
      if (!project.slug || !SLUG_PATTERN.test(project.slug)) {
        problems.push(`${label}: missing or non-URL-safe slug`);
      } else if (seenSlugs.has(project.slug)) {
        problems.push(`${label}: duplicate slug`);
      } else {
        seenSlugs.add(project.slug);
      }
      for (const field of ['title', 'description', 'category', 'year']) {
        if (!project[field] || String(project[field]).trim() === '') {
          problems.push(`${label}: missing ${field}`);
        }
      }
    }
    if (problems.length) {
      throw new Error(`Project data check failed:\n  - ${problems.join('\n  - ')}`);
    }
  }

  validateProjectData();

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

  function metaValues(html, attr, key) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tagPattern = new RegExp(`<meta\\b(?=[^>]*\\b${attr}="${escapedKey}")[^>]*>`, 'g');
    return [...html.matchAll(tagPattern)].map((match) => {
      const content = match[0].match(/\bcontent="([^"]*)"/);
      return content ? decodeEntities(content[1]).trim() : '';
    });
  }

  function validateRoute(route, html, { noindex = false, project = null } = {}) {
    const problems = [];

    const titles = [...html.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/g)].map((match) =>
      decodeEntities(match[1]).trim()
    );
    const title = titles.length === 1 ? titles[0] : '';
    if (titles.length !== 1) problems.push(`expected 1 <title>, found ${titles.length}`);
    else if (!title) problems.push('empty <title>');
    if (!noindex && /Page Not Found/.test(title)) problems.push('rendered the 404 page for a valid route');
    if (!noindex && project && title && title !== `${project.title} | ${SITE_NAME}`) {
      problems.push(`title is "${title}", expected "${project.title} | ${SITE_NAME}"`);
    }

    const descriptions = metaValues(html, 'name', 'description');
    if (descriptions.length !== 1) problems.push(`expected 1 meta description, found ${descriptions.length}`);
    else if (!descriptions[0]) problems.push('empty meta description');
    if (project && descriptions.length === 1 && descriptions[0]) {
      const lead = project.description.replace(/\s+/g, ' ').trim().slice(0, 30);
      if (!descriptions[0].startsWith(lead)) problems.push('meta description does not match this project');
    }

    const robots = metaValues(html, 'name', 'robots');
    const expectedRobots = noindex ? 'noindex, nofollow' : 'index, follow';
    if (robots.length !== 1) problems.push(`expected 1 robots directive, found ${robots.length}`);
    else if (robots[0].toLowerCase() !== expectedRobots) {
      problems.push(`robots is "${robots[0]}", expected "${expectedRobots}"`);
    }

    const canonicals = [...html.matchAll(/<link\b(?=[^>]*\brel="canonical")[^>]*>/g)].map(
      (match) => (match[0].match(/\bhref="([^"]*)"/) || [])[1] || ''
    );
    const expectedCanonical = `${baseUrl}${route === '/' ? '/' : route}`;
    if (noindex) {
      if (canonicals.length > 0) problems.push('noindex page should not have a canonical link');
    } else if (canonicals.length !== 1) {
      problems.push(`expected 1 canonical link, found ${canonicals.length}`);
    } else if (canonicals[0] !== expectedCanonical) {
      problems.push(`canonical is "${canonicals[0]}", expected "${expectedCanonical}"`);
    }

    const requiredMeta = [
      ['property', 'og:title'],
      ['property', 'og:description'],
      ['property', 'og:url'],
      ['property', 'og:image'],
      ['property', 'og:image:alt'],
      ['name', 'twitter:title'],
      ['name', 'twitter:description'],
      ['name', 'twitter:image'],
      ['name', 'twitter:image:alt']
    ];
    for (const [attr, key] of requiredMeta) {
      const values = metaValues(html, attr, key);
      if (values.length !== 1) problems.push(`expected 1 ${key}, found ${values.length}`);
      else if (!values[0]) problems.push(`empty ${key}`);
    }
    const ogUrls = metaValues(html, 'property', 'og:url');
    if (!noindex && ogUrls.length === 1 && canonicals.length === 1 && ogUrls[0] !== canonicals[0]) {
      problems.push(`og:url is "${ogUrls[0]}", expected "${canonicals[0]}"`);
    }
    const ogImages = metaValues(html, 'property', 'og:image');
    if (ogImages.length === 1 && !/^https:\/\//.test(ogImages[0])) {
      problems.push(`og:image is not absolute https: "${ogImages[0]}"`);
    }

    const ldBlocks = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(
      (match) => match[1]
    );
    if (noindex && ldBlocks.length > 0) problems.push('noindex page should not include JSON-LD');
    if (!noindex && ldBlocks.length === 0) problems.push('missing JSON-LD structured data');
    for (const block of ldBlocks) {
      try {
        const data = JSON.parse(block);
        if (!data || typeof data !== 'object' || !data['@context'] || !data['@type']) {
          problems.push('JSON-LD is missing @context or @type');
        }
      } catch (err) {
        problems.push(`JSON-LD does not parse as JSON: ${err.message}`);
      }
    }

    const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((match) =>
      decodeEntities(match[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    );
    if (h1s.length !== 1) problems.push(`expected 1 <h1>, found ${h1s.length}`);
    else if (!h1s[0]) problems.push('empty <h1>');
    else if (project && h1s[0].toLowerCase() !== project.title.trim().toLowerCase()) {
      problems.push(`h1 is "${h1s[0]}", expected "${project.title}"`);
    }

    if (problems.length) {
      throw new Error(`Prerender check failed for ${route}: ${problems.join(', ')}`);
    }
    return {
      title,
      description: descriptions[0] || '',
      canonical: canonicals[0] || ''
    };
  }

  const seenMetadata = {
    title: new Map(),
    description: new Map(),
    canonical: new Map()
  };

  for (const route of routes) {
    const html = renderRoute(route);
    const project = route.startsWith('/project/')
      ? projects.find((item) => `/project/${item.slug}` === route) || null
      : null;
    const meta = validateRoute(route, html, { project });
    for (const key of Object.keys(seenMetadata)) {
      const value = meta[key];
      if (!value) continue;
      const previous = seenMetadata[key].get(value);
      if (previous) {
        throw new Error(`Duplicate ${key} for ${route} and ${previous}: "${value}"`);
      }
      seenMetadata[key].set(value, route);
    }
    const outDir = path.resolve('dist', route === '/' ? '' : route.replace(/^\//, ''));
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'index.html');
    fs.writeFileSync(outPath, html, 'utf8');
  }
  console.log(`Prerendered ${routes.length} routes.`);

  const notFoundHtml = renderRoute('/404');
  if (/<title[^>]*>[^<]*Page Not Found/.test(notFoundHtml) === false) {
    throw new Error('Prerender check failed for /404: did not render the Page Not Found page');
  }
  validateRoute('/404', notFoundHtml, { noindex: true });
  fs.writeFileSync(path.resolve('dist/404.html'), notFoundHtml, 'utf8');

  const lastmod = new Date().toISOString().slice(0, 10);
  const sitemapEntries = routes
    .map((route) => `  <url>\n    <loc>${escapeXml(`${baseUrl}${route}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`)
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
