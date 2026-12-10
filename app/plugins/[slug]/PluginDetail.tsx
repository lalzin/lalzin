'use client';

import Link from 'next/link';
import { useContent } from '@/components/providers/ContentProvider';
import DownloadForm from '@/components/plugins/DownloadForm';
import PluginStage from '@/components/plugins/detail/PluginStage';
import InterfaceTour from '@/components/plugins/detail/InterfaceTour';
import MascotPoses from '@/components/plugins/detail/MascotPoses';
import PresetMarquee from '@/components/plugins/detail/PresetMarquee';
import { GrooveMeter, KnobMotif } from '@/components/plugins/detail/Motifs';
import { useCalm } from '@/components/plugins/detail/hooks';
import { DETAIL_TEXT } from '@/components/plugins/detail/text';
import Reveal from '@/components/ui/Reveal';
import Navbar from '@/components/Navbar';
import {
  OS_LABEL,
  availableOS,
  formatBytes,
  heroIsLandscape,
  imageSize,
  galleryOf,
  type MascotPose,
  type OS,
  type Plugin,
  type UIState,
} from '@/lib/plugins';
import { MotionConfig } from 'framer-motion';
import { ArrowLeft, Info } from 'lucide-react';

export default function PluginDetail({
  plugin,
  expired,
  turnstileSiteKey,
  others = [],
  assets = { hero: true, mascot: true, poses: [] },
}: {
  plugin: Plugin;
  expired: boolean;
  turnstileSiteKey: string;
  others?: Plugin[];
  /** Visuels présents (recensés au build), voir page.tsx. */
  assets?: { hero: boolean; mascot: boolean; poses: MascotPose[] };
}) {
  const { t, ui, lang } = useContent();
  const tx = ui.plugins;
  const dx = DETAIL_TEXT[lang] ?? DETAIL_TEXT.fr;
  const calm = useCalm();
  const features = plugin.features[lang] ?? plugin.features.fr;
  const states = galleryOf(plugin);
  // Visite de l'interface : la fenêtre principale d'abord (avec l'accroche
  // pour légende quand la galerie ne la décrit pas), puis les autres écrans.
  const [heroW0, heroH0] = imageSize(plugin.slug, 'ui-hero.webp');
  const tour: UIState[] =
    assets.hero && !states.some((s) => s.file === 'ui-hero.webp')
      ? [{ file: 'ui-hero.webp', label: plugin.tagline, width: heroW0, height: heroH0 }, ...states]
      : states;
  // Encadrés propres à un plugin (mode d'emploi, conseils), dans lib/i18n.ts.
  type Encadre = { kind: string; title: string; body: string };
  const encadres = (tx.callouts as Record<string, readonly Encadre[] | undefined>)[plugin.slug] ?? [];
  // Fenêtre paysage (Kick Lock) : la colonne de l'image s'élargit, sinon
  // elle ne fait qu'un bandeau de 250 px de haut à côté du texte.
  const paysage = heroIsLandscape(plugin.slug);
  const estInstrument = plugin.type === 'instrument';
  const usage = tx.usage[plugin.slug as keyof typeof tx.usage];
  const oses = availableOS(plugin);
  const { accent, accent2 } = plugin.colors;

  return (
    // reducedMotion="user" : framer-motion fige les déplacements quand le
    // visiteur a demandé moins d'animations (les boucles CSS le sont aussi).
    <MotionConfig reducedMotion="user">
      <main className="relative min-h-[100svh] overflow-hidden pb-24 pt-28">
        <Navbar />
        {/* Halos aux couleurs du plugin, discrets (le fond reste celui du site) */}
        <div
          aria-hidden
          className="halo left-[12%] top-[8%] h-80 w-80"
          style={{ background: accent, opacity: 0.22 }}
        />
        <div
          aria-hidden
          className="halo right-[10%] top-[45%] h-72 w-72"
          style={{ background: accent2, opacity: 0.22 }}
        />

        <div className="relative mx-auto max-w-6xl px-6">
          <Link
            href="/plugins"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-cream/45 transition-colors hover:text-cream"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            {tx.backToPlugins}
          </Link>

          {/* ── HERO ─────────────────────────────────────────────── */}
          <div
            className={`mt-8 grid items-center gap-10 sm:gap-14 ${
              paysage ? 'lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.25fr)] lg:gap-12' : 'lg:grid-cols-2'
            }`}
          >
            <div className="order-2 lg:order-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full border border-cream/15 bg-cream/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-gold">
                  {tx.eyebrow} · {tx.free}
                </span>
                <span
                  className="inline-block rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-night"
                  style={{ background: estInstrument ? accent2 : accent }}
                >
                  {estInstrument ? tx.instrument : tx.effect}
                </span>
              </div>
              <h1 className="retro-title mt-5 text-5xl sm:text-6xl">{plugin.name}</h1>
              <p className="mt-4 text-lg text-cream/80">{t(plugin.tagline)}</p>
              <p className="mt-5 leading-relaxed text-cream/65">{t(plugin.description)}</p>

              {usage && (
                <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-cream/12 bg-cream/[0.04] px-4 py-3 text-sm text-cream/75">
                  <Info className="mt-0.5 h-4 w-4 flex-none text-gold" aria-hidden />
                  {usage}
                </p>
              )}

              {(plugin.latency_note || plugin.latency_ms != null) && (
                <p className="mt-2 text-xs text-cream/45">
                  {tx.latency} :{' '}
                  {plugin.latency_note
                    ? t(plugin.latency_note)
                    : `${lang === 'fr' ? String(plugin.latency_ms).replace('.', ',') : plugin.latency_ms} ms`}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#telecharger"
                  style={{ backgroundImage: `linear-gradient(90deg, ${accent}, ${accent2})` }}
                  className="rounded-full px-7 py-3.5 text-sm font-bold text-cream shadow-lg transition-transform hover:scale-105"
                >
                  {tx.download}
                </a>
                <Link
                  href="/plugins/installation"
                  className="rounded-full border border-cream/25 px-7 py-3.5 text-sm font-bold text-cream/85 transition-colors hover:border-gold hover:text-gold"
                >
                  {tx.installGuide}
                </Link>
              </div>

              <p className="mt-5 text-xs uppercase tracking-[0.2em] text-cream/40">
                {tx.version} {plugin.version} · {oses.map((o) => OS_LABEL[o]).join(' · ')} ·{' '}
                {plugin.downloads.macos.formats.join(' · ')}
              </p>
            </div>

            <div className="order-1 flex min-w-0 justify-center lg:order-2">
              <PluginStage
                plugin={plugin}
                poses={assets.poses}
                hasHero={assets.hero}
                hasMascot={assets.mascot}
                tx={dx}
              />
            </div>
          </div>

          {/* ── POINTS FORTS ─────────────────────────────────────── */}
          <section className="mt-24">
            <Reveal>
              <h2 className="font-display text-3xl font-bold text-cream">{tx.highlights}</h2>
            </Reveal>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {features.map((f, i) => (
                <Reveal key={f} delay={i * 0.05}>
                  {/* Chaque point fort tourne un petit knob jusqu'à sa place */}
                  <div className="group relative flex h-full items-center gap-4 overflow-hidden rounded-2xl border border-cream/10 bg-cream/[0.04] p-5 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-cream/25">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-40"
                      style={{ background: i % 2 ? accent2 : accent }}
                    />
                    <KnobMotif
                      value={(i + 1) / (features.length + 1)}
                      color={i % 2 ? accent2 : accent}
                      calm={calm}
                    />
                    <p className="relative text-cream/80">{f}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          {/* ── VISITE DE L'INTERFACE ────────────────────────────── */}
          {tour.length > 0 && (
            <section className="mt-24">
              <Reveal>
                <span className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: accent }}>
                  {dx.tourEyebrow}
                </span>
                <h2 className="mt-2 font-display text-3xl font-bold text-cream">{dx.tourTitle}</h2>
                <p className="mt-2 max-w-xl text-cream/60">{dx.tourIntro}</p>
              </Reveal>
              <Reveal delay={0.05} className="mt-8">
                <InterfaceTour plugin={plugin} steps={tour} tx={dx} />
              </Reveal>
            </section>
          )}

          {/* ── ENCADRÉS (mode d'emploi, conseils) ───────────────── */}
          {encadres.length > 0 && (
            <section className="mt-16">
              <div className={`grid gap-4 ${encadres.length > 1 ? 'md:grid-cols-2' : ''}`}>
                {encadres.map((c, i) => (
                  <Reveal key={c.title} delay={i * 0.05}>
                    <div
                      className={`h-full rounded-[1.5rem] border p-6 ${
                        c.kind === 'tip' ? 'border-gold/30 bg-gold/[0.07]' : 'bg-cream/[0.05]'
                      }`}
                      style={c.kind === 'tip' ? undefined : { borderColor: `${accent}66` }}
                    >
                      {c.kind === 'tip' && (
                        <span className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                          {tx.tipLabel}
                        </span>
                      )}
                      <h3
                        className={`font-display text-xl font-bold text-cream ${c.kind === 'tip' ? 'mt-1' : ''}`}
                      >
                        {c.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-cream/75">{c.body}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          {/* ── PRESETS ──────────────────────────────────────────── */}
          <section className="mt-20">
            <Reveal>
              <h2 className="font-display text-3xl font-bold text-cream">
                {plugin.slug === 'sing-it-back' ? tx.styles : tx.presets}
              </h2>
            </Reveal>
            <Reveal delay={0.05} className="mt-6">
              <PresetMarquee presets={plugin.presets} accent={accent} accent2={accent2} />
            </Reveal>
          </section>

          {/* ── LA MASCOTTE ET SES POSES ─────────────────────────── */}
          {assets.poses.length > 0 && (
            <section className="relative mt-24">
              <div
                aria-hidden
                className="halo left-1/2 top-1/3 h-72 w-[70%] -translate-x-1/2"
                style={{ background: `linear-gradient(90deg, ${accent}, ${accent2})`, opacity: 0.12 }}
              />
              <Reveal className="relative flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span
                    className="text-xs font-semibold uppercase tracking-[0.25em]"
                    style={{ color: accent }}
                  >
                    {dx.mascotEyebrow}
                  </span>
                  <h2 className="mt-2 font-display text-3xl font-bold text-cream">{plugin.mascot}</h2>
                  <p className="mt-1 text-sm text-cream/55">
                    {dx.posesCount.replace('{n}', String(assets.poses.length))}
                  </p>
                </div>
                <GrooveMeter from={accent} to={accent2} bars={18} seed={7} className="h-10 w-40 opacity-70" />
              </Reveal>
              <div className="relative mt-8">
                <MascotPoses plugin={plugin} poses={assets.poses} tx={dx} />
              </div>
            </section>
          )}

          {/* ── TÉLÉCHARGEMENT ───────────────────────────────────── */}
          <section className="mt-24">
            <DownloadForm
              plugin={plugin}
              expired={expired}
              turnstileSiteKey={turnstileSiteKey}
              others={others}
            />
          </section>

          {/* ── CONFIGURATION REQUISE ────────────────────────────── */}
          <section className="mt-20">
            <Reveal>
              <h2 className="font-display text-3xl font-bold text-cream">{tx.requirements}</h2>
            </Reveal>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {(['macos', 'windows'] as OS[]).map((os) => {
                const d = plugin.downloads[os];
                const available = oses.includes(os);
                return (
                  <Reveal key={os}>
                    <div
                      className={`h-full rounded-2xl border p-6 ${
                        available ? 'border-cream/12 bg-cream/[0.04]' : 'border-dashed border-cream/12'
                      }`}
                    >
                      <h3 className="font-display text-xl font-bold text-cream">
                        {OS_LABEL[os]}
                        {!available && (
                          <span className="ml-3 rounded-full bg-cream/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-cream/55">
                            {tx.soon}
                          </span>
                        )}
                      </h3>
                      <dl className="mt-4 space-y-2 text-sm">
                        <div className="flex gap-2">
                          <dt className="text-cream/45">{tx.requirements} :</dt>
                          <dd className="text-cream/80">{d.requirements}</dd>
                        </div>
                        <div className="flex gap-2">
                          <dt className="text-cream/45">{tx.formats} :</dt>
                          <dd className="text-cream/80">{d.formats.join(', ')}</dd>
                        </div>
                        {available && (
                          <div className="flex gap-2">
                            <dt className="text-cream/45">{tx.size} :</dt>
                            <dd className="text-cream/80">{formatBytes(d.bytes, lang)}</dd>
                          </div>
                        )}
                        {d.includes && d.includes.length > 1 && (
                          <div className="flex gap-2">
                            <dt className="text-cream/45">{tx.includes} :</dt>
                            <dd className="text-cream/80">{d.includes.join(' + ')}</dd>
                          </div>
                        )}
                        {d.signed && (
                          <div className="flex gap-2">
                            <dt className="text-cream/45">{tx.signature} :</dt>
                            <dd className="text-teal-soft">{tx.signedApple}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </MotionConfig>
  );
}
