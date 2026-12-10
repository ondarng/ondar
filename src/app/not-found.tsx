import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#FBF8F3] text-[#14110F] flex flex-col items-center justify-center px-6 py-12 antialiased">
      <div className="w-full max-w-[400px] text-center space-y-4">
        <span className="inline-block px-3 py-1 rounded-full bg-[#EFE9DE] text-[#0B6B4B] text-xs font-extrabold uppercase tracking-wider">
          404 · Not found
        </span>
        <h1 className="text-2xl font-black tracking-tight text-[#14110F]">
          This page doesn&apos;t exist
        </h1>
        <p className="text-xs text-[#4A4540] leading-relaxed">
          The store link or page you opened may have moved or been removed.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-[15px] bg-[#0B6B4B] hover:bg-[#09593E] text-white text-xs font-extrabold transition-colors"
          >
            Go to Ondar home
          </Link>
        </div>
      </div>
    </main>
  );
}
