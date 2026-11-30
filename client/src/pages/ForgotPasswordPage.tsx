import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { filmButton, smallQuietButton } from '../components/button-styles';
import { TextField } from '../components/TextField';
import { AccountLayout, accountTextLink } from '../features/auth/AccountLayout';
import { useForgotPassword } from '../features/auth/use-auth';
import { useFormErrors } from '../features/auth/use-form-errors';

/** Giriş formunda e-posta yazılmışsa bağlantı onu buraya taşır (`state.email`). */
function emailFromState(state: unknown): string {
  return typeof state === 'object' &&
    state !== null &&
    'email' in state &&
    typeof state.email === 'string'
    ? state.email
    : '';
}

export function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState(() => emailFromState(location.state));
  const forgot = useForgotPassword();
  const formRef = useRef<HTMLFormElement>(null);
  const { fieldError, general } = useFormErrors(formRef, forgot.error, ['email']);

  if (forgot.isSuccess) {
    return (
      <AccountLayout
        title="E-postanı kontrol et"
        lead={
          <>
            <span className="break-all text-light">{forgot.variables}</span> adresiyle kayıtlı bir
            hesap varsa şifre sıfırlama bağlantısını gönderdik. Bağlantı 1 saat geçerli. Birkaç
            dakikada gelmezse gereksiz (spam) klasörüne de bak.
          </>
        }
      >
        <div className="mt-8 flex flex-col items-start gap-4">
          <button type="button" onClick={() => forgot.reset()} className={smallQuietButton}>
            Başka bir adres yaz
          </button>
          <Link to="/giris" className={`${accountTextLink} text-light-dim`}>
            Girişe dön
          </Link>
        </div>
      </AccountLayout>
    );
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    forgot.mutate(email.trim());
  };

  return (
    <AccountLayout
      title="Şifreni mi unuttun?"
      lead="Hesabının e-posta adresini yaz; yeni şifre belirlemen için bir bağlantı gönderelim."
      focusTitle={false}
    >
      <form ref={formRef} noValidate onSubmit={onSubmit} className="mt-8 space-y-6">
        <TextField
          name="email"
          label="E-posta"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (forgot.isError) forgot.reset();
          }}
          error={fieldError('email')}
        />

        {general && (
          <p role="alert" className="text-alert">
            {general}
          </p>
        )}

        <button type="submit" disabled={forgot.isPending} className={`${filmButton} w-full`}>
          {forgot.isPending ? 'Gönderiliyor…' : 'Bağlantı gönder'}
        </button>
      </form>

      <p className="mt-6 text-light-dim">
        Şifreni hatırladın mı?{' '}
        <Link to="/giris" className="text-light underline underline-offset-4 hover:no-underline">
          Giriş yap
        </Link>
      </p>
    </AccountLayout>
  );
}
