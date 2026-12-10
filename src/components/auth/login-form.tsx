'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  User,
  Wrench,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getRoleHomePath } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface DemoAccount {
  roleLabel: string;
  name: string;
  email: string;
  destination: string;
  badgeClass: string;
  icon: typeof ShieldCheck;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    roleLabel: 'Admin',
    name: 'Ananya Rao',
    email: 'admin@demo.com',
    destination: '/dashboard',
    badgeClass: 'bg-[#E3F6EE] text-[#087F5B]',
    icon: ShieldCheck,
  },
  {
    roleLabel: 'Employee',
    name: 'Priya Sharma',
    email: 'priya@demo.com',
    destination: '/portal',
    badgeClass: 'bg-[#E0F1FF] text-[#1F5A94]',
    icon: User,
  },
  {
    roleLabel: 'Technician',
    name: 'Vikram Nair',
    email: 'tech@demo.com',
    destination: '/maintenance',
    badgeClass: 'bg-[#FFF6DC] text-[#8A5A00]',
    icon: Wrench,
  },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoadingEmail, setDemoLoadingEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const performSignIn = async (loginEmail: string, loginPassword: string) => {
    setError(null);
    const supabase = createClient();

    const { data: authData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });

    if (signInError || !authData.user) {
      setError(signInError?.message || 'Invalid email or password.');
      return false;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .single();

    const targetPath = getRoleHomePath(profile?.role);
    router.push(targetPath);
    router.refresh();
    return true;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      await performSignIn(email, password);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Demo@1234');
    setDemoLoadingEmail(demoEmail);
    try {
      await performSignIn(demoEmail, 'Demo@1234');
    } finally {
      setDemoLoadingEmail(null);
    }
  };

  const isBusy = loading || demoLoadingEmail !== null;

  return (
    <div className="w-full max-w-[440px]">
      <div className="rounded-[18px] border border-[#E5ECE8] bg-white p-7 sm:p-8">
        {/* Brand Header */}
        <div className="mb-7 flex flex-col items-start">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#34C79A] text-white">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-[#1C2B26]">
                AssetFlow
              </span>
              <span className="ml-2 rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[11px] font-semibold text-[#087F5B]">
                ITAM
              </span>
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
            Welcome back
          </h1>
          <p className="mt-1 text-sm text-[#5F6F68]">
            Sign in to manage your organization&apos;s assets and operations.
          </p>
        </div>

        {/* Inline Error Alert */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#F2805A]/30 bg-[#FFE9DE] px-3.5 py-3 text-xs font-medium text-[#B23A0E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Email / Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isBusy}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isBusy}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5F6F68] hover:text-[#1C2B26]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isBusy}
            className="h-11 w-full bg-[#087F5B] text-white hover:bg-[#066B4C]"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign in'
            )}
          </Button>
        </form>

        {/* Divider */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E5ECE8]" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
            One-click demo access
          </span>
          <div className="h-px flex-1 bg-[#E5ECE8]" />
        </div>

        {/* 3 Demo Account Buttons */}
        <div className="space-y-2.5">
          {DEMO_ACCOUNTS.map((account) => {
            const Icon = account.icon;
            const isThisLoading = demoLoadingEmail === account.email;
            return (
              <button
                key={account.email}
                type="button"
                disabled={isBusy}
                onClick={() => handleDemoSignIn(account.email)}
                className="flex w-full items-center justify-between rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/60 px-3.5 py-2.5 text-left transition-colors hover:border-[#34C79A] hover:bg-[#E3F6EE]/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${account.badgeClass}`}
                  >
                    {isThisLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1C2B26]">
                        {account.roleLabel}
                      </span>
                      <span className="truncate text-xs text-[#5F6F68]">
                        · {account.name}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#5F6F68]">
                      {account.email}
                    </p>
                  </div>
                </div>
                <span className="ml-2 shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#5F6F68] border border-[#E5ECE8]">
                  {account.destination}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-[11px] text-[#5F6F68]">
          Demo password for all accounts:{' '}
          <code className="rounded bg-[#F6F9F7] px-1.5 py-0.5 font-mono text-[#1C2B26] border border-[#E5ECE8]">
            Demo@1234
          </code>
        </p>
      </div>
    </div>
  );
}
