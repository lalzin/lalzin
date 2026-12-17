'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { defaultContent, pick as pickLang, type Content, type L, type Lang } from '@/lib/content';
import { ui, type UI } from '@/lib/i18n';
import { byLang, detectLang, isLang, loadLocale } from '@/lib/locales';

const LANG_KEY = 'lalzin:lang';
/** Langue déduite au premier passage (pays + navigateur), gardée le temps de l'onglet. */
const DETECTED_KEY = 'lalzin:lang-detected';

type Ctx = {
  content: Content;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (l: L | undefined) => string;
  ui: UI;
  /** Met à jour le contenu EN MÉMOIRE (la persistance passe par l'API Supabase). */
  update: (next: Content) => void;
  reset: () => void;
  importJSON: (json: string) => boolean;
};

const ContentContext = createContext<Ctx | null>(null);

function merge(saved: Partial<Content>): Content {
  return {
    ...defaultContent,
    ...saved,
    artist: { ...defaultContent.artist, ...saved.artist },
    video: { ...defaultContent.video, ...saved.video },
    site: { ...defaultContent.site, ...saved.site },
  };
}

export function ContentProvider({
  initialContent,
  children,
}: {
  initialContent: Content;
  children: React.ReactNode;
}) {
  // Source de vérité = contenu fourni par le serveur (Supabase, sinon défauts).
  const [content, setContent] = useState<Content>(initialContent);
  const [lang, setLangState] = useState<Lang>('fr');

  // Langue : le choix du visiteur (mémorisé dans le navigateur) prime ;
  // sinon, au premier passage, on la déduit du pays (adresse IP, via /api/geo)
  // et des langues du navigateur. La déduction n'est pas mémorisée durablement.
  const apply = useCallback(async (l: Lang) => {
    try {
      await loadLocale(l);
    } catch {
      l = 'en'; // dictionnaire introuvable : l'anglais reste lisible partout
    }
    setLangState(l);
    try {
      document.documentElement.lang = l;
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: string | null = null;
      let detected: string | null = null;
      try {
        saved = localStorage.getItem(LANG_KEY);
        detected = sessionStorage.getItem(DETECTED_KEY);
      } catch {
        /* stockage indisponible */
      }
      if (isLang(saved)) return apply(saved);
      if (isLang(detected)) return apply(detected);
      let country: string | null = null;
      try {
        const res = await fetch('/api/geo', { cache: 'no-store' });
        if (res.ok) country = ((await res.json()) as { country: string | null }).country;
      } catch {
        /* hors ligne ou en local : on se fie au navigateur */
      }
      if (cancelled) return;
      const l = detectLang(country, navigator.languages ?? [navigator.language]);
      try {
        sessionStorage.setItem(DETECTED_KEY, l);
      } catch {
        /* ignore */
      }
      if (l !== 'fr') await apply(l);
    })();
    return () => {
      cancelled = true;
    };
  }, [apply]);

  const setLang = useCallback(
    (l: Lang) => {
      try {
        localStorage.setItem(LANG_KEY, l);
      } catch {
        /* ignore */
      }
      void apply(l);
    },
    [apply],
  );

  const update = useCallback((next: Content) => setContent(next), []);
  const reset = useCallback(() => setContent(defaultContent), []);

  const importJSON = useCallback((json: string) => {
    try {
      setContent(merge(JSON.parse(json)));
      return true;
    } catch {
      return false;
    }
  }, []);

  const t = useCallback((l: L | undefined) => pickLang(l, lang), [lang]);

  const value = useMemo<Ctx>(
    () => ({ content, lang, setLang, t, ui: byLang(ui, lang), update, reset, importJSON }),
    [content, lang, setLang, t, update, reset, importJSON],
  );

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent() {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error('useContent must be used within ContentProvider');
  return ctx;
}
