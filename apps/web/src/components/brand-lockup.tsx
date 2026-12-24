import Image from 'next/image';
import Link from 'next/link';
import { brand } from '@neumae/brand';
export function BrandLockup({
  href = '/labs/models',
  onClick,
}: {
  href?: string;
  onClick?: () => void;
}) {
  return (
    <Link href={href} className="brand-lockup" aria-label={brand.name + ' home'} onClick={onClick}>
      <Image src={brand.assets.symbol} width={40} height={40} className="brand-symbol" alt="" />
      <Image
        src={brand.assets.wordmark}
        width={108}
        height={36}
        className="brand-wordmark"
        alt={brand.wordmark}
      />
    </Link>
  );
}
