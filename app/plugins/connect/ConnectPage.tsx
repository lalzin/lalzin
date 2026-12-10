'use client';

import Link from 'next/link';
import { useContent } from '@/components/providers/ContentProvider';
import Navbar from '@/components/Navbar';
import Reveal from '@/components/ui/Reveal';
import { OS_LABEL, suite, type OS } from '@/lib/plugins';
import { ArrowLeft, Download, FileText, RefreshCw, Trash2, type LucideIcon } from 'lucide-react';

/** Textes de la page (FR / EN), propres à Connect. */
const TX = {
  fr: {
    title: 'Connect',
    lead: 'L’app gratuite qui installe, met à jour et désinstalle tes plugins Groove Knobs, en un clic.',
    intro:
      'Plus besoin de redemander un lien à chaque nouvelle version : Connect voit ce qui est installé sur ta machine, te prévient quand une mise à jour sort et te montre ce qui a changé.',
    features: [
      { title: 'Installer', text: 'Choisis tes plugins dans la liste, Connect s’occupe du reste (VST3, AU sur Mac).' },
      { title: 'Mettre à jour', text: 'Une nouvelle version ? Un clic, et c’est à jour. Tes réglages et tes projets ne bougent pas.' },
      { title: 'Nouveautés', text: 'Les notes de chaque version, avant d’installer : tu sais ce qui change.' },
      { title: 'Désinstaller', text: 'Un plugin ne te sert plus ? Connect le retire proprement.' },
    ],
    download: 'Télécharger pour',
    soon: 'Bientôt disponible',
    soonText: 'Connect arrive très vite. En attendant, chaque plugin se télécharge depuis sa page.',
    version: 'Version',
    account:
      'Au premier lancement, Connect te demande ton email une seule fois et t’envoie un code à 6 chiffres. Pas de compte, pas de mot de passe, pas de newsletter sans ton accord.',
    free: 'Gratuit',
  },
  en: {
    title: 'Connect',
    lead: 'The free app that installs, updates and removes your Groove Knobs plug-ins, in one click.',
    intro:
      'No more asking for a new link at every release: Connect sees what is installed on your computer, tells you when an update is out and shows you what changed.',
    features: [
      { title: 'Install', text: 'Pick your plug-ins from the list, Connect does the rest (VST3, AU on Mac).' },
      { title: 'Update', text: 'A new version? One click and you are up to date. Your settings and projects stay put.' },
      { title: 'What’s new', text: 'The notes of every version, before you install: you know what changes.' },
      { title: 'Uninstall', text: 'Done with a plug-in? Connect removes it cleanly.' },
    ],
    download: 'Download for',
    soon: 'Coming soon',
    soonText: 'Connect is almost here. Meanwhile, every plug-in can be downloaded from its own page.',
    version: 'Version',
    account:
      'On first launch, Connect asks for your email once and sends you a 6-digit code. No account, no password, and no newsletter unless you say so.',
    free: 'Free',
  },
} as const;

const ICONES: LucideIcon[] = [Download, RefreshCw, FileText, Trash2];

export default function ConnectPage({ version, available }: { version: string; available: Record<OS, boolean> }) {
  const { ui, lang } = useContent();
  const tx = TX[lang];
  const oses = (['macos', 'windows'] as OS[]).filter((os) => available[os]);

  return (
    <main className="relative min-h-[100svh] overflow-hidden pb-24 pt-28">
      <Navbar />
      <div className="halo left-[8%] top-[10%] h-80 w-80 bg-teal" />
      <div className="halo right-[10%] top-[40%] h-72 w-72 bg-magenta" />

      <div className="relative mx-auto max-w-4xl px-6">
        <Link
          href="/plugins"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-cream/45 transition-colors hover:text-cream"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          {ui.plugins.backToPlugins}
        </Link>

        <div className="mx-auto mt-12 max-w-3xl text-center">
          <span className="inline-block rounded-full border border-cream/15 bg-cream/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-gold">
            {suite.name} · {tx.free}
          </span>
          <h1 className="retro-title mt-5 text-5xl sm:text-6xl">{tx.title}</h1>
          <p className="mt-4 text-lg text-cream/80">{tx.lead}</p>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-cream/65">{tx.intro}</p>

          <div id="telecharger" className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {oses.length > 0 ? (
              oses.map((os) => (
                <a
                  key={os}
                  href={`/api/connect/app?os=${os}`}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-magenta via-coral to-gold px-7 py-3.5 text-sm font-bold text-night shadow-lg shadow-magenta/30 transition-transform hover:scale-105"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  {tx.download} {OS_LABEL[os]}
                </a>
              ))
            ) : (
              <div className="rounded-2xl border border-gold/25 bg-gold/[0.07] px-6 py-4">
                <p className="font-display text-xl font-bold text-gold">{tx.soon}</p>
                <p className="mt-1 text-sm text-cream/70">{tx.soonText}</p>
              </div>
            )}
          </div>

          {oses.length > 0 && (
            <p className="mt-5 text-xs uppercase tracking-[0.2em] text-cream/40">
              {tx.version} {version} · {oses.map((o) => OS_LABEL[o]).join(' · ')}
              {oses.length < 2 && ` · ${(['macos', 'windows'] as OS[]).filter((o) => !available[o]).map((o) => `${OS_LABEL[o]} : ${tx.soon.toLowerCase()}`).join('')}`}
            </p>
          )}
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-2">
          {tx.features.map((f, i) => {
            const Icone = ICONES[i];
            return (
              <Reveal key={f.title} delay={i * 0.05}>
                <div className="h-full rounded-[1.75rem] border border-cream/12 bg-cream/[0.04] p-7">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/15 text-gold">
                    <Icone className="h-5 w-5" aria-hidden />
                  </span>
                  <h2 className="mt-3 font-display text-2xl font-bold text-cream">{f.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-cream/70">{f.text}</p>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal>
          <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-cream/55">{tx.account}</p>
        </Reveal>

        <Reveal>
          <p className="mt-12 text-center text-sm text-cream/50">
            <Link href="/plugins" className="text-gold underline-offset-4 hover:underline">
              {ui.plugins.backToPlugins}
            </Link>
            {' · '}
            <Link href="/plugins/installation" className="underline-offset-4 hover:text-cream hover:underline">
              {ui.plugins.installGuide}
            </Link>
          </p>
        </Reveal>
      </div>
    </main>
  );
}
