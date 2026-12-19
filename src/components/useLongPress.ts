import { useRef } from 'react';

/**
 * Tap vs long-press (≥ 500 ms) on one element, plus right-click as a long-press on laptops.
 * Spread the returned handlers on a button; `onClick` is fired only for a short tap.
 */
export function useLongPress(onTap: () => void, onLong: () => void, ms = 500) {
  const timer = useRef<number | undefined>(undefined);
  const fired = useRef(false);
  const clear = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  return {
    onPointerDown: () => {
      fired.current = false;
      clear();
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLong();
      }, ms);
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: { preventDefault(): void }) => {
      e.preventDefault();
      clear();
      if (!fired.current) {
        fired.current = true;
        onLong();
      }
    },
    onClick: (e: { detail: number }) => {
      // detail 0 = keyboard (Enter/Space): always a tap, whatever a past touch left behind.
      if (fired.current && e.detail !== 0) {
        fired.current = false;
        return;
      }
      onTap();
    },
  };
}
