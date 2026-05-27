import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const outputFile = path.join(repoRoot, 'src/data/projects.generated.ts');

const portfolioUser = process.env.PORTFOLIO_GITHUB_USER || 'Sunayana225';
const topicList = (process.env.PORTFOLIO_GITHUB_TOPICS || 'portfolio')
  .split(',')
  .map((topic) => topic.trim())
  .filter(Boolean);

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const prettifyName = (value) =>
  value
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const inferCategory = (name, description, language) => {
  const text = `${name} ${description || ''} ${language || ''}`.toLowerCase();

  if (/(mobile|android|ios|expo|react native)/.test(text)) return 'mobile';
  if (/(iot|raspberry|arduino|sensor)/.test(text)) return 'iot';
  if (/(security|firewall|auth|biometric|encryption|csrf|voting)/.test(text)) return 'security';
  if (/(nlp|sentiment|search|language|knowledge|text)/.test(text)) return 'nlp';
  if (/(browser|extension|chrome)/.test(text)) return 'browser-extension';
  if (/(api|backend|server|platform)/.test(text)) return 'platform';
  if (/(ai|ml|gemini|llm|openai|machine learning|vision)/.test(text) || language === 'Python') return 'ai-ml';

  return 'web-app';
};

const fetchJson = async (url) => {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'sunayana-portfolio-sync'
    }
  });

  if (!response.ok) {
    throw new Error(`GitHub API request failed (${response.status}): ${url}`);
  }

  return response.json();
};

const collectRepositories = async () => {
  const repositories = new Map();

  for (const topic of topicList) {
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const query = new URLSearchParams({
        q: `user:${portfolioUser} topic:${topic} archived:false fork:false`,
        sort: 'updated',
        order: 'desc',
        per_page: '100',
        page: String(page)
      });

      const data = await fetchJson(`https://api.github.com/search/repositories?${query.toString()}`);
      const items = Array.isArray(data.items) ? data.items : [];

      for (const repo of items) {
        repositories.set(repo.id, repo);
      }

      hasMore = items.length === 100;
      page += 1;
    }
  }

  return Array.from(repositories.values()).sort((a, b) => {
    const dateA = Date.parse(a.pushed_at || a.created_at || '1970-01-01');
    const dateB = Date.parse(b.pushed_at || b.created_at || '1970-01-01');
    return dateB - dateA;
  });
};

const mapRepositoryToProject = (repo) => {
  const createdAt = (repo.pushed_at || repo.created_at || '').slice(0, 10) || undefined;
  const year = createdAt ? createdAt.slice(0, 4) : String(new Date().getFullYear());
  const name = repo.name || 'GitHub Project';
  const title = repo.name ? prettifyName(repo.name) : 'GitHub Project';
  const description = repo.description || `GitHub repository for ${title}.`;

  return {
    id: String(repo.id),
    title,
    category: inferCategory(name, description, repo.language),
    createdAt,
    year,
    slug: slugify(repo.name || `repo-${repo.id}`),
    githubUrl: repo.html_url,
    liveUrl: repo.homepage || undefined,
    coverImage: '/placeholder.svg',
    description,
    projectType: repo.language ? `${repo.language} repository` : 'GitHub repository',
    techStack: repo.language || 'GitHub',
    location: 'GitHub',
    images: []
  };
};

const main = async () => {
  const repositories = await collectRepositories();
  const generatedProjects = repositories.map(mapRepositoryToProject);

  const fileContents = `import type { Project } from '@/types';

export const generatedProjects: Project[] = ${JSON.stringify(generatedProjects, null, 2)};
`;

  await writeFile(outputFile, fileContents, 'utf8');
  console.log(`Synced ${generatedProjects.length} portfolio projects to ${path.relative(repoRoot, outputFile)}`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});