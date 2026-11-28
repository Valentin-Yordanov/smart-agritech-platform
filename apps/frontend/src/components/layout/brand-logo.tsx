import Image from 'next/image';
import { cn } from 'cn';

// The logo is a square illustration on its own terracotta ground, so it is shown as a rounded tile
export function BrandLogo({ size = 32, className, priority }: { size?: number; className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/logo.png"
      alt=""
      width={size}
      height={size}
      priority={priority}
      className={cn('shrink-0 rounded-lg ring-1 ring-clay-900/10', className)}
    />
  );
}
