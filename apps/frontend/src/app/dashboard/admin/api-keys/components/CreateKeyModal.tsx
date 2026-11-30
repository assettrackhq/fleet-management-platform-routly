import type { ApiScope } from '@routly/shared';
import { ModalShell } from '@routly/ui';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Input,
  Label,
  ModalFooter,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import type { ApiKeyRole, CreateApiKeyInput } from '@/lib/api';
import { MS_PER_DAY } from '@/lib/constants';
import { toDateInputValue } from '@/lib/dates';
import { scopesForRole } from '../scopes';
import { ScopePicker } from './ScopePicker';

/** What a new key may do unless the admin asks for more: look, never touch. */
const DEFAULT_SCOPES: ApiScope[] = ['read'];

interface CreateKeyModalProps {
  isOpen: boolean;
  isLoading?: boolean;
  /** The roles this admin may hand out — never above their own. */
  roles: ApiKeyRole[];
  onClose: () => void;
  onSubmit: (input: CreateApiKeyInput) => Promise<void>;
}

/** `<input type="date">` gives a date; a key expires at the end of that day. */
function endOfDay(date: string): string {
  return new Date(`${date}T23:59:59`).toISOString();
}

/** The earliest expiry the picker will accept: tomorrow. */
function tomorrow(): string {
  return toDateInputValue(new Date(Date.now() + MS_PER_DAY));
}

export function CreateKeyModal({
  isOpen,
  isLoading,
  roles,
  onClose,
  onSubmit,
}: CreateKeyModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [role, setRole] = useState<ApiKeyRole>('USER');
  const [scopes, setScopes] = useState<ApiScope[]>(DEFAULT_SCOPES);
  const [expiresOn, setExpiresOn] = useState('');
  // Read once, in a lazy initializer, rather than on every render: the clock is
  // not a pure value, and the floor only has to be right for this one session.
  const [earliest] = useState(tomorrow);

  if (!isOpen) return null;

  // Lowering the role drops the scopes it can no longer hold, so the form never
  // submits a grant the server would refuse.
  const chooseRole = (next: ApiKeyRole) => {
    setRole(next);
    setScopes((current) => scopesForRole(current, next));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || scopes.length === 0) return;
    await onSubmit({
      name: name.trim(),
      role,
      scopes,
      ...(expiresOn ? { expiresAt: endOfDay(expiresOn) } : {}),
    });
    setName('');
    setRole('USER');
    setScopes(DEFAULT_SCOPES);
    setExpiresOn('');
  };

  return (
    <ModalShell onClose={onClose} isBusy={isLoading} dirty={name !== ''} className="max-w-lg">
      <form onSubmit={submit} className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5">
        <div>
          <h2 className="font-semibold text-base text-foreground">{t('apiKeys.newKey')}</h2>
          <p className="mt-1 text-muted-foreground text-xs">{t('apiKeys.newKeyHint')}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="api-key-name">{t('common.name')}</Label>
          <Input
            id="api-key-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('apiKeys.namePlaceholder')}
            autoFocus
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="api-key-role">{t('apiKeys.role')}</Label>
          <Select value={role} onValueChange={(value) => chooseRole(value as ApiKeyRole)}>
            <SelectTrigger id="api-key-role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`apiKeys.roles.${option}` as never)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-muted-foreground text-xs">{t('apiKeys.roleHint')}</p>
        </div>

        <ScopePicker role={role} value={scopes} onChange={setScopes} />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="api-key-expiry">{t('apiKeys.expires')}</Label>
          <Input
            id="api-key-expiry"
            type="date"
            value={expiresOn}
            min={earliest}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
          <p className="text-muted-foreground text-xs">{t('apiKeys.expiryHint')}</p>
        </div>

        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading || !name.trim() || scopes.length === 0}>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('apiKeys.create')}
          </Button>
        </ModalFooter>
      </form>
    </ModalShell>
  );
}
