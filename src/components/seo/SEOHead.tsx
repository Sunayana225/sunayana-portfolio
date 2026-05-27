import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { photographerInfo } from '@/data/photographer';
import { getSiteUrl } from '@/lib/siteUrl';

interface SEOHeadProps {
  title?: string;
  description?: string;
  image?: string;
  type?: 'website' | 'article';
  /** JSON-LD structured data to inject into the page */
  jsonLd?: Record<string, unknown>;
  /** Additional keywords for this specific page */
  keywords?: string[];
  /** Set to true to prevent indexing this page */
  noIndex?: boolean;
}

export function SEOHead({
  title,
  description,
  image = 'https://images.unsplash.com/photo-1518770660439-4636190af475?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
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

  const baseUrl = getSiteUrl();
  const fullUrl = `${baseUrl}${location.pathname}`;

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
      <meta name="description" content={fullDescription} />
      <meta name="author" content={photographerInfo.name} />
      <meta name="keywords" content={allKeywords} />
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={fullDescription} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:image" content={image} />
      <meta property="og:site_name" content={photographerInfo.name} />
      <meta property="og:locale" content="en_US" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={fullDescription} />
      <meta name="twitter:image" content={image} />
      <link rel="canonical" href={fullUrl} />
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
    </Helmet>
  );
}

