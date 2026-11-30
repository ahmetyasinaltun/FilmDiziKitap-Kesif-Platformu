import { useEffect, useRef, type ReactNode } from 'react';
import { pageTitle } from '../../lib/brand';

/** Hesap sayfalarındaki metin bağlantısı ("Girişe dön", "Şimdilik gezinmeye devam et"). */
export const accountTextLink =
  'inline-flex min-h-11 items-center underline underline-offset-4 hover:text-light';

interface AccountLayoutProps {
  title: string;
  lead?: ReactNode;
  /** Durum değişince odak başlığa gelir: ekran okuyucu yeni durumu duyar. */
  focusTitle?: boolean;
  children?: ReactNode;
}

/** Giriş, kayıt, e-posta doğrulama ve şifre sayfalarının dar, tek sütunlu iskeleti. */
export function AccountLayout({ title, lead, focusTitle = true, children }: AccountLayoutProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) heading.current?.focus({ preventScroll: true });
  }, [focusTitle, title]);

  return (
    <div className="page-gutter mx-auto w-full max-w-md pt-6 sm:pt-14">
      <title>{pageTitle(title)}</title>
      <h1
        ref={heading}
        tabIndex={-1}
        className="font-display text-[2.5rem] leading-tight text-balance outline-none sm:text-[3.5rem]"
      >
        {title}
      </h1>
      {lead && <p className="mt-2 text-lg text-light-dim">{lead}</p>}
      {children}
    </div>
  );
}
