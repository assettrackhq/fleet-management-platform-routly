import type { ParseKeys } from 'i18next';
import { Building2, Mail, Shield } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { UserAvatar } from '@/components/auth/UserProfile';
import { Button, Card, Input, Label } from '@/components/ui';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { useUpdateDisplayName } from '../hooks';

/**
 * The one thing on this page a person owns: what they are called.
 *
 * Email, role and organisation are an administrator's to set — they decide who
 * may sign in and what they may see — so they are stated here rather than
 * offered as fields that would fail on save.
 */

interface ProfileDetailsProps {
  name: string | null;
  email: string | null;
  role: string;
  organizationName?: string | null;
}

// Keys rather than labels — the role is shown to the person whose role it is.
const ROLE_LABELS: Record<string, ParseKeys> = {
  SUPER_ADMIN: 'roles.SUPER_ADMIN',
  ADMIN: 'roles.ADMIN',
  USER: 'roles.USER',
};

export function ProfileDetails({ name, email, role, organizationName }: ProfileDetailsProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(name ?? '');
  const updateName = useUpdateDisplayName();

  // The field follows the server until the person starts typing; without this
  // it keeps whatever it was first rendered with after a refetch.
  useResetOnChange([name], () => setDraft(name ?? ''));

  const trimmed = draft.trim();
  const isDirty = trimmed !== (name ?? '').trim();
  const canSave = isDirty && trimmed.length > 0 && !updateName.isPending;

  const handleSave = async () => {
    try {
      await updateName.mutateAsync(trimmed);
      toast.success(t('profile.nameUpdated'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('profile.nameSaveFailed'));
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-4 border-b border-border px-6 py-5">
        <UserAvatar size="lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-foreground">
            {name || t('profile.unnamedUser')}
          </p>
          <p className="truncate text-sm text-muted-foreground">{email ?? t('profile.noEmail')}</p>
        </div>
      </div>

      <div className="space-y-4 px-6 py-5">
        <div className="space-y-1.5">
          <Label htmlFor="display-name">{t('profile.displayName')}</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="display-name"
              value={draft}
              maxLength={100}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canSave) void handleSave();
              }}
              className="max-w-xs"
              autoComplete="name"
            />
            <Button type="button" onClick={handleSave} disabled={!canSave}>
              {updateName.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t('profile.displayNameHint')}</p>
        </div>

        <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
          <Fact icon={Mail} label={t('profile.email')} value={email ?? '—'} />
          <Fact
            icon={Shield}
            label={t('profile.role')}
            value={ROLE_LABELS[role] ? t(ROLE_LABELS[role]) : role}
          />
          <Fact
            icon={Building2}
            label={t('profile.organization')}
            value={organizationName ?? '—'}
          />
        </dl>
        <p className="text-xs text-muted-foreground">{t('profile.managedByAdmin')}</p>
      </div>
    </Card>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm text-foreground" title={value}>
        {value}
      </dd>
    </div>
  );
}
