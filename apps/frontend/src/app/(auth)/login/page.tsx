'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from 'cn';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';
import { safeCallbackUrl } from '@/lib/safe-redirect';
import { useI18n } from '@/i18n/language-provider';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/auth/password-input';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function LoginPage() {
  const { user, login } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // If already logged in, redirect immediately away from login
  useEffect(() => {
    if (user) {
      const params = new URLSearchParams(window.location.search);
      const callbackUrl = params.get('callbackUrl');
      const destination = safeCallbackUrl(callbackUrl);
      router.replace(destination);
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await login({ email, password });
      toast.success(t('auth.login.welcome'));
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : t('auth.login.invalid');
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-4">
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm' }),
            'gap-1.5 text-stone-600 hover:text-stone-900'
          )}
        >
          <ArrowLeft className="h-4 w-4" />
          {t('auth.backHome')}
        </Link>

        <Card>
          <CardHeader className="space-y-2 text-center">
            <BrandLogo size={56} priority className="mx-auto rounded-xl" />
            <CardTitle className="text-xl font-bold text-stone-900">
              {t('auth.login.title')}
            </CardTitle>
            <CardDescription>
              {t('auth.login.description')}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4 pb-6">
              <div className="space-y-1.5">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="valentin@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              <Button
                type="submit"
                className="w-full bg-clay-700 text-white hover:bg-clay-800"
                disabled={submitting}
              >
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {submitting ? t('auth.login.submitting') : t('auth.login.submit')}
              </Button>
              <p className="text-center text-sm text-stone-600">
                {t('auth.login.noAccount')}{' '}
                <Link
                  href="/register"
                  className="font-semibold text-clay-700 hover:underline"
                >
                  {t('auth.login.createOne')}
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
