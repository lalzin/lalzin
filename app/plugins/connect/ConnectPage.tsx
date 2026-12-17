'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import Navbar from '@/components/Navbar';
import Reveal from '@/components/ui/Reveal';
import { OS_LABEL, suite, type OS } from '@/lib/plugins';
import { ArrowLeft, Download, FileText, RefreshCw, Trash2, type LucideIcon } from 'lucide-react';
import { byLang } from '@/lib/locales';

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
    screens: ['Mes plugins', 'Mises à jour', 'Détails et nouveautés', 'Installation'],
    shotAlt: 'Capture de l’app Groove Knobs Connect',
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
    screens: ['My plug-ins', 'Updates', 'Details and what’s new', 'Installing'],
    shotAlt: 'Screenshot of the Groove Knobs Connect app',
  },
} as const;

/** Écrans de l'app (captures réelles de Connect), dans l'ordre des onglets. */
const ECRANS = ['main', 'updates', 'detail', 'installing'] as const;
/** Mascottes qui entourent l'app : chacune flotte à son rythme. */
const MASCOTTES = [
  { slug: 'french-filter', cls: 'left-[-4%] top-[8%] w-[17%] -rotate-6' },
  { slug: 'kick-lock', cls: 'right-[-5%] top-[2%] w-[16%] rotate-6' },
  { slug: 'sing-it-back', cls: 'left-[-6%] bottom-[2%] w-[15%] rotate-3' },
  { slug: 'crackle', cls: 'right-[-4%] bottom-[6%] w-[15%] -rotate-3' },
];

/** Fenêtre de l'app : les écrans défilent tout seuls, ou au choix par les onglets. */
function Vitrine({ labels, alt }: { labels: readonly string[]; alt: string }) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  useEffect(() => {
    if (reduced || pause) return;
    const t = setInterval(() => setI((n) => (n + 1) % ECRANS.length), 4200);
    return () => clearInterval(t);
  }, [reduced, pause]);

  return (
    <div className="relative mx-auto mt-14 max-w-4xl px-[6%]">
      <div className="pointer-events-none absolute inset-x-[10%] top-[10%] -z-0 h-[80%] rounded-full bg-gradient-to-r from-magenta/40 via-coral/30 to-teal/40 blur-3xl" />
      {MASCOTTES.map((m, k) => (
        <motion.div
          key={m.slug}
          className={`pointer-events-none absolute z-20 hidden sm:block ${m.cls}`}
          animate={reduced ? undefined : { y: [0, -10, 0] }}
          transition={{ duration: 3.2 + k * 0.5, repeat: Infinity, ease: 'easeInOut', delay: k * 0.4 }}
        >
          <Image
            src={`/images/plugins/${m.slug}/mascot.webp`}
            alt=""
            width={240}
            height={240}
            className="h-auto w-full drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
          />
        </motion.div>
      ))}

      <div
        className="relative z-10 overflow-hidden rounded-2xl border border-cream/15 bg-night-deep shadow-2xl shadow-black/60"
        onMouseEnter={() => setPause(true)}
        onMouseLeave={() => setPause(false)}
      >
        <div className="flex items-center gap-1.5 border-b border-cream/10 bg-cream/[0.04] px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 truncate text-[11px] font-semibold text-cream/45">Groove Knobs Connect · {labels[i]}</span>
        </div>
        <div className="relative aspect-[2160/1400]">
          <AnimatePresence initial={false}>
            <motion.div
              key={ECRANS[i]}
              className="absolute inset-0"
              initial={reduced ? false : { opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <Image
                src={`/images/plugins/connect/app-${ECRANS[i]}.webp`}
                alt={`${alt} : ${labels[i]}`}
                fill
                sizes="(min-width: 1024px) 860px, 92vw"
                priority={i === 0}
                className="object-cover"
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="relative z-10 mt-5 flex flex-wrap justify-center gap-2">
        {labels.map((l, k) => (
          <button
            key={l}
            type="button"
            onClick={() => {
              setI(k);
              setPause(true);
            }}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
              k === i ? 'border-gold/60 bg-gold/10 text-gold' : 'border-cream/15 text-cream/55 hover:border-cream/35 hover:text-cream'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

const ICONES: LucideIcon[] = [Download, RefreshCw, FileText, Trash2];

export default function ConnectPage({ version, available }: { version: string; available: Record<OS, boolean> }) {
  const { ui, lang } = useContent();
  const tx = byLang(TX, lang);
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

        <Vitrine labels={tx.screens} alt={tx.shotAlt} />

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
