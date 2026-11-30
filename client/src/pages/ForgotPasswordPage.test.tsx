import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { apiError, mockApi, renderApp } from '../test/app';
import { AuthPage } from './AuthPage';
import { ForgotPasswordPage } from './ForgotPasswordPage';

const routes = [
  { path: '/giris', element: <AuthPage mode="login" /> },
  { path: '/sifremi-unuttum', element: <ForgotPasswordPage /> },
];

const EMAIL = 'deneme@example.com';

async function requestLink(email = EMAIL) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('E-posta'), email);
  await user.click(screen.getByRole('button', { name: 'Bağlantı gönder' }));
  return user;
}

describe('girişten "Şifremi unuttum"', () => {
  async function typeIdentifierAndFollow(identifier: string) {
    mockApi({});
    renderApp(routes, '/giris');
    const user = userEvent.setup();
    await user.click(await screen.findByLabelText('Kullanıcı adı veya e-posta'));
    await user.paste(identifier);
    await user.click(screen.getByRole('link', { name: 'Şifremi unuttum' }));
    return screen.findByLabelText('E-posta');
  }

  it('girişte yazılan e-postayı taşır', async () => {
    expect(await typeIdentifierAndFollow(` ${EMAIL}`)).toHaveValue(EMAIL);
  });

  it('kullanıcı adını e-posta kutusuna taşımaz', async () => {
    expect(await typeIdentifierAndFollow('deneme')).toHaveValue('');
  });
});

describe('şifre sıfırlama bağlantısı isteme', () => {
  it('adresi gönderir; kayıtlı olup olmadığını söylemeden "e-postanı kontrol et" der', async () => {
    const api = mockApi({ 'POST /auth/forgot-password': { status: 204 } });
    renderApp(routes, '/sifremi-unuttum');

    await requestLink();

    // Odak başlığa geçer: form kaybolurken ekran okuyucu yeni durumu duyar.
    expect(await screen.findByRole('heading', { name: 'E-postanı kontrol et' })).toHaveFocus();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(screen.getByText(/kayıtlı bir hesap varsa/)).toBeInTheDocument();
    expect(api.calls.find((call) => call.method === 'POST')?.body).toEqual({ email: EMAIL });
  });

  it('"Başka bir adres yaz" formu yazılan adresle geri getirir', async () => {
    mockApi({ 'POST /auth/forgot-password': { status: 204 } });
    renderApp(routes, '/sifremi-unuttum');
    const user = await requestLink('yanlis@example.com');

    await user.click(await screen.findByRole('button', { name: 'Başka bir adres yaz' }));

    expect(screen.getByLabelText('E-posta')).toHaveValue('yanlis@example.com');
  });

  it('adres hatasını kutunun altında gösterir ve odağı kutuya taşır', async () => {
    mockApi({
      'POST /auth/forgot-password': apiError(400, 'Gönderilen bilgiler geçersiz.', {
        email: ['Geçerli bir e-posta adresi gir.'],
      }),
    });
    renderApp(routes, '/sifremi-unuttum');

    await requestLink('deneme');

    const email = screen.getByLabelText('E-posta');
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
    expect(email).toHaveFocus();
    expect(email).toHaveAccessibleDescription('Geçerli bir e-posta adresi gir.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('hız sınırı ve e-posta servisi hatasını genel uyarı olarak gösterir', async () => {
    mockApi({
      'POST /auth/forgot-password': apiError(
        429,
        'Bu adres için çok fazla şifre sıfırlama isteği geldi. 60 dakika sonra tekrar dene.',
      ),
    });
    renderApp(routes, '/sifremi-unuttum');

    await requestLink();

    expect(await screen.findByRole('alert')).toHaveTextContent(/60 dakika sonra tekrar dene/);
    expect(screen.getByRole('heading', { name: 'Şifreni mi unuttun?' })).toBeInTheDocument();
  });
});
