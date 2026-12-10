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

/** Pointeur précis (souris, trackpad) : l'inclinaison 3D n'a de sens qu'avec lui. */
export function useFinePointer(): boolean {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const maj = () => setFine(mq.matches);
    maj();
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, []);
  return fine;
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
