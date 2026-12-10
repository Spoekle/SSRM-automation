/**
 * Publish an element's rendered height as a CSS custom property on :root.
 *
 * Used by the navbar and footer so overlays/panels can sit between them with
 * `top-(--app-header-h)` / `bottom-(--app-footer-h)` instead of hard-coded offsets.
 */

import { useLayoutEffect, useRef } from 'react';

export function useCssVarHeight<T extends HTMLElement>(varName: string) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement;

    const update = () => {
      root.style.setProperty(varName, `${element.getBoundingClientRect().height}px`);
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty(varName);
    };
  }, [varName]);

  return ref;
}
