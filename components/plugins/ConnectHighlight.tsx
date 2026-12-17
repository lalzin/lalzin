'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import { suite } from '@/lib/plugins';
import { byLang } from '@/lib/locales';

const TX = {
  fr: {
    eyebrow: 'Nouvelle app · Gratuit',
    title: 'Groove Knobs Connect',
    text: 'L’app qui installe, met à jour et désinstalle tes plugins en un clic. Elle te prévient quand une nouvelle version sort et te montre ce qui change.',
    cta: 'Découvrir Connect',
    alt: 'L’app Groove Knobs Connect : la liste des plugins et leurs mises à jour',
  },
  en: {
    eyebrow: 'New app · Free',
    title: 'Groove Knobs Connect',
    text: 'The app that installs, updates and removes your plug-ins in one click. It tells you when a new version is out and shows you what changed.',
    cta: 'Discover Connect',
    alt: 'The Groove Knobs Connect app: the plug-ins and their updates',
  },
} as const;

/**
 * Encart de Groove Knobs Connect sur /plugins, sous celui de la suite (même
 * gabarit) : visible quand Connect est activé dans /admin.
 */
export default function ConnectHighlight() {
  const { lang } = useContent();
  const tx = byLang(TX, lang);

  return (
    <article className="relative overflow-hidden rounded-[1.75rem] border border-cyan-300/25 bg-gradient-to-br from-cyan-300/[0.08] via-cream/[0.03] to-gold/[0.06] sm:flex sm:items-center">
      <Link href="/plugins/connect" className="block sm:w-[44%] sm:flex-none sm:p-5 sm:pr-0">
        <Image
          src="/images/plugins/connect/app-main.webp"
          alt={tx.alt}
          width={1600}
          height={1038}
          sizes="(max-width: 640px) 100vw, 420px"
          className="h-auto w-full sm:rounded-2xl sm:border sm:border-cream/15"
        />
      </Link>

      <div className="p-5 sm:p-7">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-300">
          {suite.name} · {tx.eyebrow}
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-bold text-cream sm:text-3xl">{tx.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-cream/70">{tx.text}</p>

        <div className="mt-5">
          <Link
            href="/plugins/connect"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-cyan-300/40 bg-cyan-300/10 px-6 py-3 text-sm font-bold text-cream transition-transform hover:scale-[1.03]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            {tx.cta}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
