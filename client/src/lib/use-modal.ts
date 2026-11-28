import { useEffect, useRef, type RefObject } from 'react';

/**
 * Açık bir panelin dışındaki her şey `inert` olur: Tab arkadaki sayfaya kaçamaz, ekran okuyucu
 * yalnız paneli görür. Escape kapatır, arkadaki sayfa kaymaz. Kapanışta önce `inert` kalkar,
 * sonra odak paneli açan düğmeye döner; tersi olsaydı odak erişilemeyen düğmeye gidemezdi.
 * Fragmandaki düzenle aynı (features/perde/Perde.tsx). Panel açıkken bağlanır, kapanınca
 * bileşenle birlikte söner.
 */
export function useModal(
  root: RefObject<HTMLElement | null>,
  initialFocus: RefObject<HTMLElement | null>,
  returnFocus: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  // Her çizimde yeni bir `onClose` gelebilir; etki yeniden kurulup odağı oynatmasın.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const returnTarget = returnFocus.current;
    const inerted: HTMLElement[] = [];
    for (let node = root.current; node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling === node || !(sibling instanceof HTMLElement) || sibling.inert) continue;
        sibling.setAttribute('inert', '');
        inerted.push(sibling);
      }
    }
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    initialFocus.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      html.style.overflow = overflow;
      for (const element of inerted) element.removeAttribute('inert');
      returnTarget?.focus();
    };
  }, [root, initialFocus, returnFocus]);
}
