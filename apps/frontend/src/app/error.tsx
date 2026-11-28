'use client';

import { useEffect } from 'react';
import { RouteFallback } from '@/components/layout/route-fallback';

// Catches render errors in any page so users get a retry instead of a blank screen
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <RouteFallback kind="error" onRetry={retry} />;
}
