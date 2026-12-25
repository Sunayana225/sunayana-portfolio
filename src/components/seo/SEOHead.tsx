import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { photographerInfo } from '@/data/photographer';
import { getSiteUrl } from '@/lib/siteUrl';

interface SEOHeadProps {
  title?: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article';
  /** JSON-LD structured data to inject into the page */
  jsonLd?: Record<string, unknown>;
  /** Additional keywords for this specific page */
  keywords?: string[];
  /** Set to true to prevent indexing this page */
  noIndex?: boolean;
}

const DEFAULT_OG_IMAGE_PATH = '/og-image.png';
const OG_IMAGE_WIDTH = '1200';
const OG_IMAGE_HEIGHT = '630';

function toMetaDescription(text: string, max = 158) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:—-]+$/, '')}…`;
}

export function SEOHead({
  title,
  description,
  image,
  imageAlt,
  type = 'website',
  jsonLd,
  keywords = [],
  noIndex = false
}: SEOHeadProps) {
  const location = useLocation();

  const fullTitle = title
    ? `${title} | ${photographerInfo.name}`
    : `${photographerInfo.name} - ${photographerInfo.tagline}`;

  const defaultDescription = photographerInfo.heroIntroduction;
  const fullDescription = description || defaultDescription;
  const metaDescription = toMetaDescription(fullDescription);

  const baseUrl = getSiteUrl();
  const normalizedPath =
    location.pathname === '/' ? '/' : location.pathname.replace(/\/+$/, '').toLowerCase();
  const fullUrl = `${baseUrl}${normalizedPath}`;

  const defaultImage = `${baseUrl}${DEFAULT_OG_IMAGE_PATH}`;
  const isPlaceholder = !image || /placeholder\.svg(\?|$)/.test(image);
  const absoluteImage = isPlaceholder
    ? defaultImage
    : /^https?:\/\//.test(image)
      ? image
      : `${baseUrl}${image.startsWith('/') ? '' : '/'}${image}`;
  const imageIsDefault = absoluteImage === defaultImage;

  const baseKeywords = [
    'full-stack developer',
    'ai ml engineer',
    'ui ux designer',
    'portfolio',
    photographerInfo.name,
    'react',
    'typescript',
    'python',
    'next.js',
    'vite',
    'software engineer',
    'web developer',
    'computer science',
    'VIT',
    'india'
  ];

  const allKeywords = [...new Set([...baseKeywords, ...keywords])].join(', ');

  const structuredData = jsonLd || {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: fullTitle,
    description: fullDescription,
    url: fullUrl,
    author: {
      '@type': 'Person',
      name: photographerInfo.name,
      jobTitle: photographerInfo.tagline,
      url: baseUrl,
      sameAs: [
        photographerInfo.socialLinks.github,
        photographerInfo.socialLinks.linkedin,
        photographerInfo.socialLinks.devpost
      ].filter(Boolean)
    }
  };

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={metaDescription} />
      <meta name="author" content={photographerInfo.name} />
      <meta name="keywords" content={allKeywords} />
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:image" content={absoluteImage} />
      {imageIsDefault && <meta property="og:image:width" content={OG_IMAGE_WIDTH} />}
      {imageIsDefault && <meta property="og:image:height" content={OG_IMAGE_HEIGHT} />}
      <meta property="og:image:alt" content={imageAlt || `${photographerInfo.name} — ${photographerInfo.tagline}`} />
      <meta property="og:site_name" content={photographerInfo.name} />
      <meta property="og:locale" content="en_US" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={metaDescription} />
      <meta name="twitter:image" content={absoluteImage} />
      <meta name="twitter:image:alt" content={imageAlt || `${photographerInfo.name} — ${photographerInfo.tagline}`} />
      {!noIndex && <link rel="canonical" href={fullUrl} />}
      {!noIndex && <script type="application/ld+json">{JSON.stringify(structuredData)}</script>}
    </Helmet>
  );
}
