import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Layers } from 'lucide-react';
import { LoginForm } from '@/components/auth/login-form';

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[#F6F9F7] lg:grid lg:grid-cols-2">
      {/* Left: Sign-in Form */}
      <div className="flex flex-col justify-between px-4 py-8 sm:px-8 lg:px-12">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5F6F68] transition-colors hover:text-[#087F5B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to overview</span>
          </Link>
        </div>

        <div className="my-8 flex items-center justify-center">
          <LoginForm />
        </div>

        <p className="text-center text-xs text-[#5F6F68] lg:text-left">
          AssetFlow ITAM · Role-based demo environment
        </p>
      </div>

      {/* Right: Workspace Photo Side Panel */}
      <div className="relative hidden overflow-hidden border-l border-[#E5ECE8] bg-[#1C2B26] lg:block">
        <img
          src="/images/hero-workspace.webp"
          alt="Modern office workspace managed with AssetFlow"
          className="h-full w-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1C2B26]/90 via-[#1C2B26]/35 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <Layers className="h-3.5 w-3.5 text-[#34C79A]" />
            <span>Live Fleet Operations</span>
          </div>
          <h2 className="max-w-md text-2xl font-bold leading-snug tracking-tight">
            Every asset. Every owner. Every repair. One place.
          </h2>
          <p className="mt-2 max-w-md text-sm text-white/80">
            Explore Admin, Employee, Technician, and Manager workflows with one-click demo sign-in.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-medium text-white/90">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#34C79A]" />
              QR Scan &amp; Instant Reporting
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur-sm">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#34C79A]" />
              ML Failure Risk &amp; AI SQL
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
