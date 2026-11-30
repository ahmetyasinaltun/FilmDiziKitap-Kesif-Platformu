import { useRef, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { filmButton } from '../components/button-styles';
import { TextField } from '../components/TextField';
import { AccountLayout } from '../features/auth/AccountLayout';
import { useResetPassword } from '../features/auth/use-auth';
import { useFormErrors } from '../features/auth/use-form-errors';
import { ApiError } from '../lib/api';

const newLink = (
  <Link to="/sifremi-unuttum" className={`${filmButton} mt-8 w-fit`}>
    Yeni bağlantı iste
  </Link>
);

/**
 * E-postadaki bağlantı (`?kod=...`). Kod yalnız form gönderilince harcanır: e-posta servislerinin
 * güvenlik taraması bağlantıyı önceden açsa bile bir şey olmaz.
 */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const code = params.get('kod');

  if (!code) {
    return (
      <AccountLayout
        title="Bağlantı eksik"
        lead="Bu adreste şifre sıfırlama kodu yok. E-postadaki bağlantıyı yeniden aç ya da yeni bir bağlantı iste."
      >
        {newLink}
      </AccountLayout>
    );
  }
  return <ResetForm code={code} />;
}

function ResetForm({ code }: { code: string }) {
  const reset = useResetPassword();
  const formRef = useRef<HTMLFormElement>(null);
  const { fieldError, general } = useFormErrors(formRef, reset.error, ['password']);

  // Kullanılmış, süresi dolmuş ya da bozuk kod: aynı formu tekrar göndermek işe yaramaz,
  // sıradaki adım yeni bağlantı istemek. Şifre hatası ise formda, kutunun altında kalır.
  const error = reset.error instanceof ApiError ? reset.error : null;
  if (error && (error.code === 'INVALID_TOKEN' || error.fields?.token)) {
    return (
      <AccountLayout
        title="Bağlantı geçersiz"
        lead={
          error.code === 'INVALID_TOKEN'
            ? error.message
            : 'Bu bağlantı eksik ya da bozuk. Yeni bir bağlantı iste.'
        }
      >
        {newLink}
      </AccountLayout>
    );
  }

  if (reset.isSuccess) {
    return (
      <AccountLayout
        title="Şifren değişti"
        lead="Bu cihazda giriş yaptın. Diğer cihazlardaki oturumların güvenlik için kapatıldı."
      >
        <Link to="/kutuphane" className={`${filmButton} mt-8 w-fit`}>
          Kütüphaneme git
        </Link>
      </AccountLayout>
    );
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    reset.mutate({ token: code, password: typeof password === 'string' ? password : '' });
  };

  return (
    <AccountLayout
      title="Yeni şifre belirle"
      lead="Kaydettiğinde bu cihazda giriş yapmış olursun; diğer cihazlardaki oturumların kapanır."
      focusTitle={false}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={onSubmit}
        onChange={() => {
          if (reset.isError) reset.reset();
        }}
        className="mt-8 space-y-6"
      >
        <TextField
          name="password"
          label="Yeni şifre"
          type="password"
          autoComplete="new-password"
          hint="En az 8 karakter."
          required
          error={fieldError('password')}
        />

        {general && (
          <p role="alert" className="text-alert">
            {general}
          </p>
        )}

        <button type="submit" disabled={reset.isPending} className={`${filmButton} w-full`}>
          {reset.isPending ? 'Kaydediliyor…' : 'Şifremi kaydet'}
        </button>
      </form>
    </AccountLayout>
  );
}
