import Image from 'next/image';

/** The shop's logo: flower monogram and name, side by side. The shop header stacks them on phones (storefront.css). */
export function BrandLogo() {
  return (
    <span className="brand-logo">
      <Image src="/images/logo-mark.webp" alt="" width={199} height={240} className="brand-logo-mark" loading="eager" unoptimized />
      <Image src="/images/logo-name.svg" alt="Pastels and Dazzle" width={564} height={37} className="brand-logo-name" loading="eager" unoptimized />
    </span>
  );
}
