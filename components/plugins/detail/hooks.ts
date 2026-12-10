'use client';

import { useEffect, useState } from 'react';

/**
 * Le visiteur a demandé moins d'animations (prefers-reduced-motion).
 * Faux au premier rendu (serveur et hydratation identiques), puis lu dans
 * le navigateur : pas d'écart d'hydratation, et la version calme s'installe
 * dès le montage.
 */
export function useCalm(): boolean {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const maj = () => setCalm(mq.matches);
    maj();
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, []);
  return calm;
}

/** L'onglet est visible : les boucles s'arrêtent quand il passe en arrière-plan. */
export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const maj = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', maj);
    return () => document.removeEventListener('visibilitychange', maj);
  }, []);
  return visible;
}
