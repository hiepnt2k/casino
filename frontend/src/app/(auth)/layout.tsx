import Link from 'next/link';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative h-dvh overflow-hidden bg-[#090b10] text-[#f6f1e7]">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(/casino-bg.jpg)' }} />
      <div aria-hidden className="absolute inset-0 bg-[rgba(9,11,16,0.62)]" />
      <div className="relative z-10 h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex min-h-full flex-col px-4">
          <header className="shrink-0 pt-4">
            <Link href="/" className="inline-flex min-h-10 items-center text-sm font-bold text-[#e7dcc8] hover:text-[#f0d78c]">
              ← Back to games
            </Link>
          </header>
          <div className="m-auto w-full max-w-[420px] py-4">
            <div className="rounded-3xl border border-[#e4c36a]/30 bg-[rgba(16,18,24,0.88)] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-8">
              {children}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
