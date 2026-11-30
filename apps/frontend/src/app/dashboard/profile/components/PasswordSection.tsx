import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, Checkbox, Input, Label } from '@/components/ui';
import { useChangePassword } from '../hooks';
import { MIN_PASSWORD_LENGTH, passwordProblem } from '../utils';

/**
 * Changing your own password.
 *
 * The API serves `change-password`, so the page does not say "contact your
 * administrator to reset your password". Asking someone else to rotate a
 * password means the new one passes through a second person.
 */

const EMPTY = { current: '', next: '', confirmation: '' };

export function PasswordSection() {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const changePassword = useChangePassword();

  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((previous) => ({ ...previous, [key]: event.target.value }));
    setProblem(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const found = passwordProblem(form.current, form.next, form.confirmation);
    if (found) {
      setProblem(found);
      return;
    }

    try {
      await changePassword.mutateAsync({
        currentPassword: form.current,
        newPassword: form.next,
        revokeOtherSessions: signOutOthers,
      });
      setForm(EMPTY);
      toast.success(
        signOutOthers ? t('profile.passwordChangedSignedOut') : t('profile.passwordChanged')
      );
    } catch (error) {
      setProblem(error instanceof Error ? error.message : t('profile.passwordChangeFailed'));
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b border-border px-6 py-4">
        <h2 className="text-base font-semibold text-foreground">{t('profile.password')}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {t('profile.passwordHint', { min: MIN_PASSWORD_LENGTH })}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
        <Field
          id="current-password"
          label={t('profile.currentPassword')}
          value={form.current}
          onChange={set('current')}
          autoComplete="current-password"
        />
        <Field
          id="new-password"
          label={t('profile.newPassword')}
          value={form.next}
          onChange={set('next')}
          autoComplete="new-password"
        />
        <Field
          id="confirm-password"
          label={t('profile.repeatPassword')}
          value={form.confirmation}
          onChange={set('confirmation')}
          autoComplete="new-password"
        />

        <label className="flex items-start gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={signOutOthers}
            onChange={(event) => setSignOutOthers(event.target.checked)}
            className="mt-0.5"
          />
          <span>
            {t('profile.signOutElsewhere')}
            <span className="block text-xs">{t('profile.signOutElsewhereHint')}</span>
          </span>
        </label>

        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}

        <Button type="submit" disabled={changePassword.isPending}>
          {changePassword.isPending ? t('profile.changing') : t('profile.changePassword')}
        </Button>
      </form>
    </Card>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  autoComplete: string;
}) {
  return (
    <div className="max-w-xs space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
      />
    </div>
  );
}
