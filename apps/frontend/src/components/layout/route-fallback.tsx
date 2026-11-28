'use client';

import Link from 'next/link';
import { AlertTriangle, SearchX } from 'lucide-react';
import { cn } from 'cn';
import { Button, buttonVariants } from '@/components/ui/button';
import { useI18n } from '@/i18n/language-provider';

// Shared full-page fallback for app/error.tsx and app/not-found.tsx
export function RouteFallback({ kind, onRetry }: { kind: 'error' | 'not-found'; onRetry?: () => void }) {
  const { t } = useI18n();
  const isError = kind === 'error';
  const Icon = isError ? AlertTriangle : SearchX;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div
        className={cn(
          'mb-4 flex h-14 w-14 items-center justify-center rounded-2xl',
          isError ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
        )}
      >
        <Icon className="h-7 w-7" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">
        {t(isError ? 'common.errorTitle' : 'common.notFoundTitle')}
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        {t(isError ? 'common.errorGeneric' : 'common.notFoundText')}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {onRetry && (
          <Button type="button" onClick={onRetry} className="bg-emerald-700 text-white hover:bg-emerald-800">
            {t('common.retry')}
          </Button>
        )}
        <Link href="/" className={buttonVariants({ variant: 'outline' })}>
          {t('common.home')}
        </Link>
      </div>
    </div>
  );
}
