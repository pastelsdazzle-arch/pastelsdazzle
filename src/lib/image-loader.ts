/**
 * Custom next/image loader. Cloudinary images are delivered (resized, f_auto/q_auto) straight from
 * Cloudinary's CDN, so Vercel's image-optimisation quota is never consumed. Other images (local
 * /images/* assets) are served as-is from the static CDN; the width is appended as a harmless query
 * parameter so every srcset entry is distinct and Next doesn't warn that the loader ignores width.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const marker = '/image/upload/';
  if (src.startsWith('https://res.cloudinary.com/') && src.includes(marker)) {
    const i = src.indexOf(marker) + marker.length;
    return `${src.slice(0, i)}f_auto,q_auto,c_limit,w_${width}/${src.slice(i)}`;
  }
  return `${src}${src.includes('?') ? '&' : '?'}w=${width}`;
}
