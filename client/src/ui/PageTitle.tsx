import { useEffect } from 'react';

/**
 * Names the page in the browser tab. Set directly rather than with a
 * React 19 <title>, because the browser uses the first <title> in the
 * document and index.html already has one.
 */
export function PageTitle({ children }: { children: string }) {
  useEffect(() => {
    document.title = `${children} · Stubline`;
  }, [children]);
  return null;
}
