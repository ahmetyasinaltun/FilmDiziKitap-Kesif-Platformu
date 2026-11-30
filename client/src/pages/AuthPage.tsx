import { Navigate, useSearchParams } from 'react-router';
import { AccountLayout } from '../features/auth/AccountLayout';
import { AuthForm } from '../features/auth/AuthForm';
import { useSession } from '../features/auth/use-auth';
import { safeNextPath } from '../lib/safe-path';

const COPY = {
  login: { title: 'Giriş yap', lead: 'Kütüphanene kaldığın yerden devam et.' },
  register: {
    title: 'Hesap oluştur',
    lead: 'İzlediklerini ve okuduklarını kaydet, puanla, sırada ne olduğunu unutma.',
  },
};

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user } = useSession();
  const [params] = useSearchParams();
  const { title, lead } = COPY[mode];

  if (user) {
    const next = safeNextPath(params.get('next'), '/kutuphane');
    // Yeni hesap önce "e-postanı kontrol et" ekranına uğrar; oradan kaldığı yere döner.
    const to =
      mode === 'register' && !user.emailVerified
        ? `/eposta-dogrula?${new URLSearchParams({ next })}`
        : next;
    return <Navigate to={to} replace />;
  }

  return (
    <AccountLayout title={title} lead={lead} focusTitle={false}>
      <AuthForm mode={mode} />
    </AccountLayout>
  );
}
