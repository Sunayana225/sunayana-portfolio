// Fixed production origin so canonical and social URLs never point at a
// per-deployment Vercel preview host. Override with VITE_SITE_URL if the domain changes.
const PRODUCTION_URL = 'https://sunayana-and-me.vercel.app';

export function getSiteUrl() {
  const configured = import.meta.env?.VITE_SITE_URL;
  return (configured || PRODUCTION_URL).replace(/\/+$/, '');
}
