import localImages from './local-images.json';

/**
 * Custom next/image loader. Photos uploaded in the admin are resized and converted by Cloudinary on its own CDN,
 * so Vercel's image-optimisation quota is never used. The shop's own photos in /images have ready-made WebP copies
 * (see scripts/build-images.mjs); the smallest one that is wide enough is served.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const marker = '/image/upload/';
  if (src.startsWith('https://res.cloudinary.com/') && src.includes(marker)) {
    const i = src.indexOf(marker) + marker.length;
    return `${src.slice(0, i)}f_auto,q_auto,c_limit,w_${width}/${src.slice(i)}`;
  }
  const name = /^\/images\/([\w-]+)\.jpg$/.exec(src)?.[1];
  const widths = name ? (localImages as Record<string, number[]>)[name] : undefined;
  if (widths) return `/images/r/${name}-${widths.find((w) => w >= width) ?? widths[widths.length - 1]}.webp`;
  // Any other file is served as it is; the query only keeps every size's address distinct for next/image.
  return `${src}${src.includes('?') ? '&' : '?'}w=${width}`;
}
