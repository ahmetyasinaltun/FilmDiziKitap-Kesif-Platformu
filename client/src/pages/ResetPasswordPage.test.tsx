import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useSession } from '../features/auth/use-auth';
import { apiError, mockApi, renderApp, testUser } from '../test/app';
import { ResetPasswordPage } from './ResetPasswordPage';

/** Kütüphane yerine oturumu gösteren basit bir sayfa: sıfırlamadan sonra kimin içeride olduğu. */
function SessionProbe() {
  const { user } = useSession();
  return <p>{user ? `Oturum: ${user.username}` : 'Ziyaretçi'}</p>;
}

const routes = [
  { path: '/sifre-sifirla', element: <ResetPasswordPage /> },
  { path: '/kutuphane', element: <SessionProbe /> },
  { path: '/sifremi-unuttum', element: <p>Şifremi unuttum sayfası</p> },
];

const CODE = 'k'.repeat(43);
const invalidToken = {
  status: 400,
  body: {
    error: {
      code: 'INVALID_TOKEN',
      message: 'Şifre sıfırlama bağlantısı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste.',
    },
  },
};

async function submitPassword(password = 'yeni-sifre-456') {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Yeni şifre'), password);
  await user.click(screen.getByRole('button', { name: 'Şifremi kaydet' }));
  return user;
}

describe('yeni şifre belirleme', () => {
  it('kod yalnız form gönderilince harcanır; sonra bu cihazda oturum açık', async () => {
    const api = mockApi({
      'POST /auth/reset-password': { body: { user: testUser } },
    });
    renderApp(routes, `/sifre-sifirla?kod=${CODE}`);

    await screen.findByLabelText('Yeni şifre');
    // E-posta servislerinin güvenlik taraması bağlantıyı açsa bile bir şey olmaz.
    expect(api.calls.some((call) => call.method === 'POST')).toBe(false);

    const user = await submitPassword();

    expect(await screen.findByRole('heading', { name: 'Şifren değişti' })).toHaveFocus();
    expect(screen.getByText(/Diğer cihazlardaki oturumların/)).toBeInTheDocument();
    expect(api.calls.find((call) => call.method === 'POST')?.body).toEqual({
      token: CODE,
      password: 'yeni-sifre-456',
    });

    await user.click(screen.getByRole('link', { name: 'Kütüphaneme git' }));
    expect(await screen.findByText('Oturum: deneme')).toBeInTheDocument();
  });

  it('geçersiz bağlantıda formu kaldırır ve yeni bağlantı istetir', async () => {
    mockApi({ 'POST /auth/reset-password': invalidToken });
    renderApp(routes, `/sifre-sifirla?kod=${CODE}`);

    await submitPassword();

    expect(await screen.findByRole('heading', { name: 'Bağlantı geçersiz' })).toHaveFocus();
    expect(screen.getByText(invalidToken.body.error.message)).toBeInTheDocument();
    expect(screen.queryByLabelText('Yeni şifre')).toBeNull();
    expect(screen.getByRole('link', { name: 'Yeni bağlantı iste' })).toHaveAttribute(
      'href',
      '/sifremi-unuttum',
    );
  });

  it('şifre hatasında formda kalır; hata kutunun altında, odak kutuda', async () => {
    mockApi({
      'POST /auth/reset-password': apiError(400, 'Gönderilen bilgiler geçersiz.', {
        password: ['Şifre en az 8 karakter olmalı.'],
      }),
    });
    renderApp(routes, `/sifre-sifirla?kod=${CODE}`);

    await submitPassword('kisa');

    const password = screen.getByLabelText('Yeni şifre');
    await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'));
    expect(password).toHaveFocus();
    expect(password).toHaveAccessibleDescription('Şifre en az 8 karakter olmalı.');
    expect(screen.getByRole('heading', { name: 'Yeni şifre belirle' })).toBeInTheDocument();
  });

  it('adreste kod yoksa yeni bağlantı istetir', async () => {
    mockApi({});
    renderApp(routes, '/sifre-sifirla');

    expect(await screen.findByRole('heading', { name: 'Bağlantı eksik' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yeni bağlantı iste' })).toHaveAttribute(
      'href',
      '/sifremi-unuttum',
    );
  });
});
