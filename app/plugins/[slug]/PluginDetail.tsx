'use client';

import Link from 'next/link';
import { MotionConfig } from 'framer-motion';
import { ArrowLeft, Check, Info, Mail, MonitorSmartphone } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import DownloadForm from '@/components/plugins/DownloadForm';
import ProductStage from '@/components/plugins/detail/ProductStage';
import InSession from '@/components/plugins/detail/InSession';
import { SHOWCASES } from '@/components/plugins/detail/showcase';
import FeatureChain from '@/components/plugins/detail/FeatureChain';
import PresetMarquee from '@/components/plugins/detail/PresetMarquee';
import SuiteCarousel from '@/components/plugins/detail/SuiteCarousel';
import { DETAIL_TEXT, fill } from '@/components/plugins/detail/text';
import Reveal from '@/components/ui/Reveal';
import Navbar from '@/components/Navbar';
import {
  OS_LABEL,
  availableOS,
  formatBytes,
  imageSize,
  galleryOf,
  type OS,
  type Plugin,
  type UIState,
} from '@/lib/plugins';

/** DAW courants qui chargent du VST3 ou de l'AU (texte seul, pas de logos). */
const DAWS = ['Ableton Live', 'Logic Pro', 'FL Studio', 'Bitwig Studio', 'Cubase', 'Studio One', 'Reaper'];

/**
 * Page d'un plugin, pensée produit :
 *  1. hero : la fenêtre du plugin en grand, le signal qui la traverse et le
 *     knob qu'on tourne ; à côté, la carte de téléchargement ;
 *  2. compatibilité (DAW, formats) ;
 *  3. présentation, puis « Ta première minute » en trois étapes ;
 *  4. les points forts en chaîne, avec la vue de l'interface ;
 *  5. encadrés, presets, formulaire de téléchargement, configuration ;
 *  6. le reste de la suite en carrousel.
 */
export default function PluginDetail({
  plugin,
  expired,
  turnstileSiteKey,
  others = [],
  suitePublished = false,
  assets = { hero: true, mascot: true },
}: {
  plugin: Plugin;
  expired: boolean;
  turnstileSiteKey: string;
  /** Les autres plugins publiés (carrousel de fin). */
  others?: Plugin[];
  /** L'installateur de toute la suite est en ligne : lien vers sa page. */
  suitePublished?: boolean;
  /** Visuels présents (recensés au build), voir page.tsx. */
  assets?: { hero: boolean; mascot: boolean };
}) {
  const { t, ui, lang } = useContent();
  const tx = ui.plugins;
  const dx = DETAIL_TEXT[lang] ?? DETAIL_TEXT.fr;
  const vitrine = SHOWCASES[plugin.slug];
  const features = plugin.features[lang] ?? plugin.features.fr;
  // Écrans de l'interface : la fenêtre principale d'abord, puis la galerie.
  const states = galleryOf(plugin);
  const [heroW, heroH] = imageSize(plugin.slug, 'ui-hero.webp');
  const screens: UIState[] =
    assets.hero && !states.some((s) => s.file === 'ui-hero.webp')
      ? [{ file: 'ui-hero.webp', label: plugin.tagline, width: heroW, height: heroH }, ...states]
      : states;
  // Encadrés propres à un plugin (mode d'emploi, conseils), dans lib/i18n.ts.
  type Encadre = { kind: string; title: string; body: string };
  const encadres = (tx.callouts as Record<string, readonly Encadre[] | undefined>)[plugin.slug] ?? [];
  const estInstrument = plugin.type === 'instrument';
  const usage = tx.usage[plugin.slug as keyof typeof tx.usage];
  const oses = availableOS(plugin);
  const formats = Array.from(new Set(oses.flatMap((os) => plugin.downloads[os].formats)));
  const sansAax = !formats.includes('AAX');
  const { accent, accent2 } = plugin.colors;
  const chip =
    'rounded-full border border-cream/15 bg-cream/[0.05] px-3 py-1 text-xs font-semibold text-cream/80';

  return (
    // reducedMotion="user" : framer-motion fige les déplacements quand le
    // visiteur a demandé moins d'animations (les boucles CSS le sont aussi).
    <MotionConfig reducedMotion="user">
      <main className="relative min-h-[100svh] overflow-hidden pb-24 pt-28">
        <Navbar />
        {/* Halos aux couleurs du plugin, discrets (le fond reste celui du site) */}
        <div
          aria-hidden
          className="halo left-[8%] top-[6%] h-80 w-80"
          style={{ background: accent, opacity: 0.2 }}
        />
        <div
          aria-hidden
          className="halo right-[8%] top-[40%] h-72 w-72"
          style={{ background: accent2, opacity: 0.2 }}
        />

        <div className="relative mx-auto max-w-6xl px-6">
          <Link
            href="/plugins"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-cream/45 transition-colors hover:text-cream"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            {tx.backToPlugins}
          </Link>

          {/* ── HERO : le plugin + la carte de téléchargement ───────── */}
          <div className="mt-6 grid items-center gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-10">
            <ProductStage plugin={plugin} hasHero={assets.hero} hasMascot={assets.mascot} dx={dx} />

            <aside className="rounded-[1.75rem] border border-cream/12 bg-night-soft/70 p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)] backdrop-blur sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-cream/15 bg-cream/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                  {tx.eyebrow}
                </span>
                <span
                  className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-night"
                  style={{ background: estInstrument ? accent2 : accent }}
                >
                  {estInstrument ? tx.instrument : tx.effect}
                </span>
              </div>
              <h1 className="retro-title mt-4 text-4xl sm:text-5xl">{plugin.name}</h1>
              <p className="mt-2 text-cream/75">{t(plugin.tagline)}</p>

              <p
                className="mt-5 bg-clip-text font-display text-3xl font-bold text-transparent"
                style={{ backgroundImage: `linear-gradient(90deg, ${accent}, ${accent2})` }}
              >
                {dx.free}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {oses.map((os) => (
                  <span key={os} className={chip}>
                    {OS_LABEL[os]}
                  </span>
                ))}
                {formats.map((f) => (
                  <span key={f} className={chip}>
                    {f}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-cream/40">
                {tx.version} {plugin.version}
              </p>

              <a
                href="#telecharger"
                style={{ backgroundImage: `linear-gradient(90deg, ${accent}, ${accent2})` }}
                className="mt-5 block rounded-full px-6 py-3.5 text-center text-sm font-bold text-cream shadow-lg transition-transform hover:scale-[1.03]"
              >
                {tx.download}
              </a>
              <Link
                href="/plugins/installation"
                className="mt-3 block text-center text-sm font-semibold text-cream/65 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                {tx.installGuide}
              </Link>

              <ul className="mt-5 space-y-2 border-t border-cream/10 pt-5 text-sm text-cream/65">
                <li className="flex items-start gap-2.5">
                  <MonitorSmartphone
                    className="mt-0.5 h-4 w-4 flex-none"
                    style={{ color: accent }}
                    aria-hidden
                  />
                  {oses.map((o) => OS_LABEL[o]).join(' · ')}
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 flex-none" style={{ color: accent }} aria-hidden />
                  {formats.join(' · ')}
                </li>
                <li className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 flex-none" style={{ color: accent }} aria-hidden />
                  {dx.trustEmail}
                </li>
              </ul>
            </aside>
          </div>

          {/* ── COMPATIBILITÉ ─────────────────────────────────────── */}
          <Reveal className="mt-16">
            <div className="flex flex-col gap-4 rounded-[1.5rem] border border-cream/10 bg-cream/[0.03] p-5 sm:p-6 md:flex-row md:items-center md:gap-8">
              <div className="flex-none">
                <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: accent }}>
                  {dx.madeFor}
                </p>
                <p className="mt-1 text-xs text-cream/45">
                  {dx.madeForNote}
                  {sansAax && <> {dx.noAax}</>}
                </p>
              </div>
              <ul className="flex flex-wrap gap-2">
                {DAWS.map((d) => (
                  <li
                    key={d}
                    className="rounded-full border border-cream/12 px-3.5 py-1.5 text-sm font-semibold text-cream/80"
                  >
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          {/* ── LE PLUGIN ─────────────────────────────────────────── */}
          <section className="mt-20 grid gap-6 lg:grid-cols-[minmax(0,0.55fr)_minmax(0,1.45fr)] lg:gap-12">
            <Reveal>
              <h2 className="font-display text-3xl font-bold text-cream">{dx.about}</h2>
            </Reveal>
            <Reveal delay={0.05}>
              <p className="text-lg leading-relaxed text-cream/75">{t(plugin.description)}</p>
              {usage && (
                <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-cream/12 bg-cream/[0.04] px-4 py-3 text-sm text-cream/75">
                  <Info className="mt-0.5 h-4 w-4 flex-none text-gold" aria-hidden />
                  {usage}
                </p>
              )}
              {(plugin.latency_note || plugin.latency_ms != null) && (
                <p className="mt-3 text-xs text-cream/45">
                  {tx.latency} :{' '}
                  {plugin.latency_note
                    ? t(plugin.latency_note)
                    : `${lang === 'fr' ? String(plugin.latency_ms).replace('.', ',') : plugin.latency_ms} ms`}
                </p>
              )}
            </Reveal>
          </section>

          {/* ── VITRINE PROPRE AU PLUGIN (sinon session de DAW) ──── */}
          {vitrine ? (
            <section className="mt-24">
              <Reveal>
                <span className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: accent }}>
                  {t(vitrine.eyebrow)}
                </span>
                <h2 className="mt-2 font-display text-3xl font-bold text-cream">{t(vitrine.title)}</h2>
              </Reveal>
              <div className="mt-8">
                <vitrine.Comp plugin={plugin} />
              </div>
            </section>
          ) : (
            assets.hero && (
              <section className="mt-24">
                <Reveal>
                  <span className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: accent }}>
                    {dx.sessionEyebrow}
                  </span>
                  <h2 className="mt-2 font-display text-3xl font-bold text-cream">{dx.session}</h2>
                </Reveal>
                <div className="mt-8">
                  <InSession plugin={plugin} dx={dx} />
                </div>
              </section>
            )
          )}

          {/* ── POINTS FORTS EN CHAÎNE ───────────────────────────── */}
          {features.length > 0 && (
            <section className="mt-24">
              <Reveal>
                <span className="text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: accent }}>
                  {dx.chainEyebrow}
                </span>
                <h2 className="mt-2 font-display text-3xl font-bold text-cream">{tx.highlights}</h2>
              </Reveal>
              <div className="mt-8">
                <FeatureChain plugin={plugin} features={features} screens={screens} dx={dx} />
              </div>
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
          {plugin.presets.length > 0 && (
            <section className="mt-20">
              <Reveal className="flex items-baseline gap-3">
                <h2 className="font-display text-3xl font-bold text-cream">
                  {plugin.slug === 'sing-it-back' ? tx.styles : tx.presets}
                </h2>
                <span className="text-sm font-semibold" style={{ color: accent }}>
                  {fill(dx.presetsCount, { n: plugin.presets.length })}
                </span>
              </Reveal>
              <Reveal delay={0.05} className="mt-6">
                <PresetMarquee presets={plugin.presets} accent={accent} accent2={accent2} />
              </Reveal>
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

          {/* ── LE RESTE DE LA SUITE ─────────────────────────────── */}
          {others.length > 0 && (
            <section className="mt-24">
              <Reveal className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">
                    {dx.suiteEyebrow}
                  </span>
                  <h2 className="mt-2 font-display text-3xl font-bold text-cream">{dx.suiteRest}</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {suitePublished && (
                    <Link
                      href="/plugins/suite"
                      className="rounded-full bg-gradient-to-r from-magenta to-coral px-5 py-2.5 text-sm font-bold text-cream transition-transform hover:scale-105"
                    >
                      {tx.suiteCta}
                    </Link>
                  )}
                  <Link
                    href="/plugins"
                    className="rounded-full border border-cream/25 px-5 py-2.5 text-sm font-bold text-cream/85 transition-colors hover:border-gold hover:text-gold"
                  >
                    {tx.backToPlugins}
                  </Link>
                </div>
              </Reveal>
              <div className="mt-8">
                <SuiteCarousel plugins={others} dx={dx} />
              </div>
            </section>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}
