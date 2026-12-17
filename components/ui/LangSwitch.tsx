'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import { LANGS, LANG_NAMES } from '@/lib/locales';

/** Sélecteur de langue : code de la langue en cours, menu des six langues. */
export default function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useContent();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={LANG_NAMES[lang]}
        className="flex items-center gap-1.5 rounded-full border border-cream/15 bg-cream/5 px-3 py-1.5 text-xs font-bold uppercase text-cream/80 transition-colors hover:text-cream"
      >
        <Globe className="h-3.5 w-3.5" aria-hidden />
        {lang}
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Language"
          className="absolute right-0 z-50 mt-2 min-w-[10rem] overflow-hidden rounded-2xl border border-cream/15 bg-night/95 p-1 shadow-xl backdrop-blur"
        >
          {LANGS.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={lang === l}
                lang={l}
                onClick={() => {
                  setLang(l);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                  lang === l ? 'bg-gradient-to-r from-magenta to-coral font-bold text-night' : 'text-cream/75 hover:bg-cream/10 hover:text-cream'
                }`}
              >
                <span>{LANG_NAMES[l]}</span>
                {lang === l ? <Check className="h-3.5 w-3.5" aria-hidden /> : <span className="text-[10px] uppercase text-cream/40">{l}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
