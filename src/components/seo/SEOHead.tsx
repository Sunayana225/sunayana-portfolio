import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { photographerInfo } from '@/data/photographer';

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

  const baseUrl = window.location.origin;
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

  useEffect(() => {
    document.title = fullTitle;

    const updateMetaTag = (name: string, content: string, isProperty = false) => {
      const attribute = isProperty ? 'property' : 'name';
      let element = document.querySelector(`meta[${attribute}="${name}"]`);

      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }

      element.setAttribute('content', content);
    };

    // Core meta tags
    updateMetaTag('description', fullDescription);
    updateMetaTag('author', photographerInfo.name);
    updateMetaTag('keywords', allKeywords);
    updateMetaTag('robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    // Open Graph
    updateMetaTag('og:title', fullTitle, true);
    updateMetaTag('og:description', fullDescription, true);
    updateMetaTag('og:type', type, true);
    updateMetaTag('og:url', fullUrl, true);
    updateMetaTag('og:image', image, true);
    updateMetaTag('og:site_name', photographerInfo.name, true);
    updateMetaTag('og:locale', 'en_US', true);

    // Twitter Card
    updateMetaTag('twitter:card', 'summary_large_image');
    updateMetaTag('twitter:title', fullTitle);
    updateMetaTag('twitter:description', fullDescription);
    updateMetaTag('twitter:image', image);

    // Canonical URL
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', fullUrl);

    // JSON-LD Structured Data
    const existingJsonLd = document.querySelector('script[data-seo-jsonld]');
    if (existingJsonLd) {
      existingJsonLd.remove();
    }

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

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-seo-jsonld', 'true');
    script.textContent = JSON.stringify(structuredData);
    document.head.appendChild(script);

    return () => {
      const cleanupScript = document.querySelector('script[data-seo-jsonld]');
      if (cleanupScript) cleanupScript.remove();
    };
  }, [fullTitle, fullDescription, fullUrl, image, type, allKeywords, noIndex, jsonLd, baseUrl]);

  return null;
}

