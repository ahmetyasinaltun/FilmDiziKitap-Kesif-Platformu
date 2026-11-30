import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { filmButton } from '../../components/button-styles';
import { TextField } from '../../components/TextField';
import { accountTextLink } from './AccountLayout';
import { useAuthForm } from './use-auth';
import { useFormErrors } from './use-form-errors';

type Mode = 'login' | 'register';

const FORMS = {
  login: {
    submit: 'Giriş yap',
    pending: 'Giriş yapılıyor…',
    switchText: 'Hesabın yok mu?',
    switchLabel: 'Kayıt ol',
    switchPath: '/kayit',
    fields: [
      {
        name: 'identifier',
        label: 'Kullanıcı adı veya e-posta',
        autoComplete: 'username',
        type: 'text',
      },
      { name: 'password', label: 'Şifre', autoComplete: 'current-password', type: 'password' },
    ],
  },
  register: {
    submit: 'Hesap oluştur',
    pending: 'Hesap oluşturuluyor…',
    switchText: 'Hesabın var mı?',
    switchLabel: 'Giriş yap',
    switchPath: '/giris',
    fields: [
      {
        name: 'username',
        label: 'Kullanıcı adı',
        autoComplete: 'username',
        type: 'text',
        hint: '3-20 karakter; harf, rakam ve alt çizgi.',
      },
      { name: 'email', label: 'E-posta', autoComplete: 'email', type: 'email' },
      {
        name: 'password',
        label: 'Şifre',
        autoComplete: 'new-password',
        type: 'password',
        hint: 'En az 8 karakter.',
      },
    ],
  },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const form = FORMS[mode];
  const auth = useAuthForm(mode === 'login' ? 'login' : 'register');
  const [params] = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const { fieldError, general } = useFormErrors(
    formRef,
    auth.error,
    form.fields.map((field) => field.name),
  );
  // Girişte e-posta yazıldıysa "Şifremi unuttum" onu bir sonraki sayfaya taşır.
  const [identifier, setIdentifier] = useState('');
  const typedEmail = identifier.includes('@') ? identifier.trim() : '';

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    // Oturum açılınca sayfa kendiliğinden yönlendirir (AuthPage).
    auth.mutate(body);
  };

  return (
    <>
      <form
        ref={formRef}
        noValidate
        onSubmit={onSubmit}
        onChange={(event) => {
          const input = event.target;
          if (input instanceof HTMLInputElement && input.name === 'identifier') {
            setIdentifier(input.value);
          }
          if (auth.isError) auth.reset();
        }}
        className="mt-8 space-y-6"
      >
        {form.fields.map((field) => (
          <div key={field.name}>
            <TextField
              required
              autoCapitalize="none"
              spellCheck={false}
              {...field}
              error={fieldError(field.name)}
            />
            {mode === 'login' && field.name === 'password' && (
              <div className="flex justify-end">
                <Link
                  to="/sifremi-unuttum"
                  state={typedEmail ? { email: typedEmail } : undefined}
                  className={`${accountTextLink} text-light-dim`}
                >
                  Şifremi unuttum
                </Link>
              </div>
            )}
          </div>
        ))}

        {general && (
          <p role="alert" className="text-alert">
            {general}
          </p>
        )}

        <button type="submit" disabled={auth.isPending} className={`${filmButton} w-full`}>
          {auth.isPending ? form.pending : form.submit}
        </button>
      </form>

      <p className="mt-6 text-light-dim">
        {form.switchText}{' '}
        <Link
          to={{ pathname: form.switchPath, search: params.toString() }}
          replace
          className="text-light underline underline-offset-4 hover:no-underline"
        >
          {form.switchLabel}
        </Link>
      </p>
    </>
  );
}
