import { useEffect, type RefObject } from 'react';
import { ApiError } from '../../lib/api';

/**
 * Sunucu hatasını forma dağıtır: alan hatası ilgili kutunun altında, gerisi genel uyarı olarak.
 * Hata gelince odak hatalı kutuya taşınır: klavye ve ekran okuyucu kullanan kişi sorunu hemen bulsun.
 */
export function useFormErrors(
  form: RefObject<HTMLFormElement | null>,
  error: Error | null,
  fieldNames: readonly string[],
) {
  const fields = error instanceof ApiError ? error.fields : undefined;
  const fieldError = (name: string) => fields?.[name]?.[0];
  // Alan hatası varken aynı mesaj ikinci kez genel uyarı olarak çıkmaz.
  const general = error && !fieldNames.some((name) => fieldError(name)) ? error.message : null;

  useEffect(() => {
    if (!error) return;
    form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [error, form]);

  return { fieldError, general };
}
