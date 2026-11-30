import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';

/** A field's validation error, whose message is a `validation.*` key. */
export function FieldMessage({ error }: { error?: { message?: string } }) {
  const { t } = useTranslation();
  if (!error?.message) return null;
  return (
    <p role="alert" className="mt-1 text-xs text-error">
      {t(error.message as ParseKeys)}
    </p>
  );
}
