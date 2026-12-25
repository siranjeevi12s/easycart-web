import { useEffect } from 'react';

// Also support SPA navigation and local previews without Netlify rewrites.
export default function PublicDocument({ page }: { page: 'privacy-policy' | 'terms-and-conditions' }) {
  const href = '/' + page + '.html';
  useEffect(() => { window.location.replace(href); }, [href]);
  return <a href={href}>{page === 'privacy-policy' ? 'Privacy Policy' : 'Terms and Conditions'}</a>;
}
