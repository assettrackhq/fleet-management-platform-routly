import { Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, PageBody, PageHeader, PageShell } from '@/components/ui';
import type { GrantEligibleUser } from '@/lib/api';
import { GrantManager, UserPicker } from './components';

export default function AccessControlPage() {
  const { t } = useTranslation();
  const [selectedUser, setSelectedUser] = useState<GrantEligibleUser | null>(null);

  return (
    <PageShell>
      <PageBody>
        <PageHeader title={t('admin.accessTitle')} description={t('admin.accessSubtitle')} />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-3">
          <div className="min-w-0 xl:col-span-1">
            <UserPicker selectedUserId={selectedUser?.id ?? null} onSelect={setSelectedUser} />
          </div>

          <div className="min-w-0 xl:col-span-2">
            {selectedUser ? (
              <GrantManager user={selectedUser} />
            ) : (
              <Card className="gap-0">
                <EmptyState icon={Users} title={t('admin.selectUser')} />
              </Card>
            )}
          </div>
        </div>
      </PageBody>
    </PageShell>
  );
}
