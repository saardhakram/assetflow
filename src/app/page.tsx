import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Layers,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getRoleHomePath } from '@/lib/auth';

const FEATURES = [
  {
    title: 'QR scan',
    description:
      'Scan any printed asset label with a phone camera or look up by tag to view ownership and history in seconds.',
    icon: QrCode,
    tint: 'bg-[#E3F6EE] text-[#087F5B]',
  },
  {
    title: 'One-tap reporting',
    description:
      'Employees report hardware issues straight from a scanned asset card with issue chips and photo attachments.',
    icon: Wrench,
    tint: 'bg-[#FFE9DE] text-[#B23A0E]',
  },
  {
    title: 'AI assistant',
    description:
      'Ask plain-English questions about warranty expiries, repair spend, and device holders—powered by Gemini SQL.',
    icon: Sparkles,
    tint: 'bg-[#E0F1FF] text-[#1F5A94]',
  },
  {
    title: 'ML failure prediction',
    description:
      'Logistic risk scoring flags aging or high-repair hardware before a sudden breakdown disrupts your team.',
    icon: Activity,
    tint: 'bg-[#FFF6DC] text-[#8A5A00]',
  },
  {
    title: 'Live updates',
    description:
      'Real-time Supabase subscriptions keep Kanban maintenance boards, asset status, and acknowledgements in sync.',
    icon: Radio,
    tint: 'bg-[#E3F6EE] text-[#087F5B]',
  },
  {
    title: 'Role-based access',
    description:
      'Dedicated workspaces and Row-Level Security for Admins, Managers, Technicians, and Employees.',
    icon: ShieldCheck,
    tint: 'bg-[#E0F1FF] text-[#1F5A94]',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Register & tag',
    description: 'Add hardware, generate printable QR labels, and track straight-line depreciation.',
  },
  {
    step: '02',
    title: 'Assign & acknowledge',
    description: 'Allocate devices to employees with one-click digital handoff acknowledgement.',
  },
  {
    step: '03',
    title: 'Scan & report',
    description: 'Anyone can scan a QR code on mobile to inspect status or log a repair ticket.',
  },
  {
    step: '04',
    title: 'Predict & resolve',
    description: 'Technicians triage tickets on a live Kanban board while ML spots at-risk gear.',
  },
];

export default async function RootPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    redirect(getRoleHomePath(profile?.role));
  }

  return (
    <div className="min-h-screen bg-[#F6F9F7] text-[#1C2B26]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5ECE8] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#34C79A] text-white">
              <Layers className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#1C2B26]">
              AssetFlow
            </span>
            <span className="hidden rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[11px] font-semibold text-[#087F5B] sm:inline-block">
              ITAM
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-semibold text-[#5F6F68] transition-colors hover:text-[#1C2B26]"
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#087F5B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#066B4C]"
            >
              <span>Try the live demo</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5ECE8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#087F5B]">
                <span className="h-2 w-2 rounded-full bg-[#34C79A]" />
                <span>IT Asset Management · Built for modern teams</span>
              </div>

              <h1 className="mt-5 text-3xl font-bold leading-[1.12] tracking-tight text-[#1C2B26] sm:text-5xl">
                Every asset. Every owner. Every repair. One place.
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5F6F68] sm:text-lg">
                Track laptops, monitors, switches, and office gear from purchase to retirement—with QR scanning, live repair boards, ML failure prediction, and natural-language AI queries.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#087F5B] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#066B4C]"
                >
                  <span>Try the live demo</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#qr-demo"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#E5ECE8] bg-white px-5 text-sm font-semibold text-[#1C2B26] transition-colors hover:border-[#34C79A] hover:bg-[#E3F6EE]/40"
                >
                  <QrCode className="h-4 w-4 text-[#087F5B]" />
                  <span>Watch QR flow</span>
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#5F6F68]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#087F5B]" />
                  4 demo roles ready
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#087F5B]" />
                  No setup required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#087F5B]" />
                  Supabase RLS + Realtime
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-[22px] border border-[#E5ECE8] bg-white p-2.5 shadow-sm">
                <div className="overflow-hidden rounded-[16px]">
                  <img
                    src="/images/hero-workspace.webp"
                    alt="Modern office workspace with managed IT assets"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6 Feature Cards */}
        <section className="border-y border-[#E5ECE8] bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
                Capabilities
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#1C2B26] sm:text-3xl">
                Everything IT, operations, and employees need
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-[18px] border border-[#E5ECE8] bg-[#F6F9F7]/60 p-6 transition-colors hover:border-[#34C79A] hover:bg-white"
                  >
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feature.tint}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-bold text-[#1C2B26]">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5F6F68]">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4-Step How It Works */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
              How it works
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#1C2B26] sm:text-3xl">
              From asset intake to predictive maintenance in four steps
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-[18px] border border-[#E5ECE8] bg-white p-5"
              >
                <span className="inline-flex rounded-lg bg-[#E3F6EE] px-2.5 py-1 font-mono text-xs font-bold text-[#087F5B]">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-bold text-[#1C2B26]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5F6F68]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* QR Flow GIF Showcase */}
        <section
          id="qr-demo"
          className="border-t border-[#E5ECE8] bg-white py-16"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F6EE] px-3 py-1 text-xs font-semibold text-[#087F5B]">
                <QrCode className="h-3.5 w-3.5" />
                <span>Mobile QR Workflow</span>
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#1C2B26] sm:text-3xl">
                Scan a tag. Inspect the asset. Report a problem in taps.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5F6F68] sm:text-base">
                Every device gets a printable QR label. Scanning or looking up the tag opens the live asset card with current assignee, warranty status, and one-tap issue reporting directly to the maintenance board.
              </p>
              <div className="mt-6">
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#087F5B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#066B4C]"
                >
                  <span>Try the live demo</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="flex justify-center lg:col-span-6">
              <div className="w-full max-w-[300px] overflow-hidden rounded-[28px] border-4 border-[#1C2B26] bg-[#1C2B26] p-1.5 shadow-lg">
                <img
                  src="/images/qr-flow.gif"
                  alt="AssetFlow mobile QR scan to asset card to problem report flow"
                  className="w-full rounded-[22px] bg-[#F6F9F7]"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5ECE8] bg-[#F6F9F7] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-[#5F6F68] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#087F5B]" />
            <span className="font-semibold text-[#1C2B26]">AssetFlow</span>
            <span>· IT Asset Management &amp; Operations</span>
          </div>
          <Link
            href="/login"
            className="font-semibold text-[#087F5B] hover:underline"
          >
            Sign in to live demo →
          </Link>
        </div>
      </footer>
    </div>
  );
}
