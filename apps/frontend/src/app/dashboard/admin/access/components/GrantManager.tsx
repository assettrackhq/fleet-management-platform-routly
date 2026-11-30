import { Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Card, DeleteConfirmModal } from '@/components/ui';
import type { MultiSelectOption } from '@/components/ui/MultiSelectCombobox';
import {
  useGrantGroup,
  useGrantVehicle,
  useGroups,
  useRevokeGroup,
  useRevokeVehicle,
  useUserGrants,
  useVehicles,
} from '@/hooks';
import type { GrantEligibleUser } from '@/lib/api';
import { cn } from '@/lib/utils';
import { type GrantItem, GrantSection } from './GrantSection';

interface GrantManagerProps {
  user: GrantEligibleUser;
}

export function GrantManager({ user }: GrantManagerProps) {
  const { t } = useTranslation();
  const { data, isLoading } = useUserGrants(user.id);
  const { data: vehiclesData } = useVehicles({ limit: 100 });
  const { data: groupsData } = useGroups({ limit: 100 });

  const grantVehicle = useGrantVehicle();
  const revokeVehicle = useRevokeVehicle();
  const grantGroup = useGrantGroup();
  const revokeGroup = useRevokeGroup();
  const [revoking, setRevoking] = useState<{ kind: 'vehicle' | 'group'; id: string } | null>(null);

  const vehicleOptions: MultiSelectOption[] = useMemo(
    () => (vehiclesData?.data ?? []).map((v) => ({ value: v.id, label: v.name })),
    [vehiclesData?.data]
  );
  const groupOptions: MultiSelectOption[] = useMemo(
    () => (groupsData?.data ?? []).map((g) => ({ value: g.id, label: g.name })),
    [groupsData?.data]
  );

  const vehicleGrants: GrantItem[] = useMemo(
    () =>
      (data?.vehicleGrants ?? []).map((g) => ({
        id: g.id,
        resourceId: g.vehicleId,
        label: g.vehicle?.name ?? g.vehicleId,
      })),
    [data?.vehicleGrants]
  );
  const groupGrants: GrantItem[] = useMemo(
    () =>
      (data?.groupGrants ?? []).map((g) => ({
        id: g.id,
        resourceId: g.groupId,
        label: g.group?.name ?? g.groupId,
      })),
    [data?.groupGrants]
  );

  const isRestricted = vehicleGrants.length > 0 || groupGrants.length > 0;
  const revokingLabel = (revoking?.kind === 'group' ? groupGrants : vehicleGrants).find(
    (g) => g.resourceId === revoking?.id
  )?.label;

  const addVehicles = async (ids: string[]) => {
    try {
      await Promise.all(
        ids.map((vehicleId) => grantVehicle.mutateAsync({ userId: user.id, vehicleId }))
      );
      toast.success(t('admin.vehicleGranted'));
    } catch {
      toast.error(t('admin.vehicleGrantFailed'));
    }
  };
  const removeVehicle = async (vehicleId: string) => {
    try {
      await revokeVehicle.mutateAsync({ userId: user.id, vehicleId });
      toast.success(t('admin.vehicleRevoked'));
    } catch {
      toast.error(t('admin.vehicleRevokeFailed'));
    }
  };
  const addGroups = async (ids: string[]) => {
    try {
      await Promise.all(ids.map((groupId) => grantGroup.mutateAsync({ userId: user.id, groupId })));
      toast.success(t('admin.groupGranted'));
    } catch {
      toast.error(t('admin.groupGrantFailed'));
    }
  };
  const removeGroup = async (groupId: string) => {
    try {
      await revokeGroup.mutateAsync({ userId: user.id, groupId });
      toast.success(t('admin.groupRevoked'));
    } catch {
      toast.error(t('admin.groupRevokeFailed'));
    }
  };
  const confirmRevoke = async () => {
    if (revoking?.kind === 'group') await removeGroup(revoking.id);
    else if (revoking) await removeVehicle(revoking.id);
    setRevoking(null);
  };

  return (
    <Card className="p-6 space-y-6 gap-0">
      <div>
        <h3 className="text-lg font-semibold text-foreground">{user.name ?? user.email}</h3>
        <p className="text-sm text-muted-foreground wrap-anywhere">{user.email}</p>
      </div>

      <div
        className={cn(
          'flex items-start gap-3 p-3 rounded-md border',
          isRestricted ? 'bg-warning/12 border-warning/25' : 'bg-info/12 border-info/25'
        )}
      >
        {isRestricted ? (
          <ShieldAlert className="w-5 h-5 text-warning shrink-0 mt-0.5" />
        ) : (
          <ShieldCheck className="w-5 h-5 text-info shrink-0 mt-0.5" />
        )}
        <div className="text-sm">
          <p className={cn('font-medium', isRestricted ? 'text-warning' : 'text-info')}>
            {isRestricted ? t('admin.restrictedAccess') : t('admin.fullAccess')}
          </p>
          <p className="text-muted-foreground mt-0.5 flex items-center gap-1">
            <Info className="w-3.5 h-3.5" />
            {t('admin.grantsHint')}
          </p>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('admin.loadingGrants')}</p>
      ) : (
        <div className="space-y-6">
          <GrantSection
            title={t('common.vehicles')}
            grants={vehicleGrants}
            options={vehicleOptions}
            onAdd={addVehicles}
            onRemove={(id) => setRevoking({ kind: 'vehicle', id })}
            emptyLabel={t('admin.noVehicleGrants')}
          />
          <GrantSection
            title={t('common.groups')}
            grants={groupGrants}
            options={groupOptions}
            onAdd={addGroups}
            onRemove={(id) => setRevoking({ kind: 'group', id })}
            emptyLabel={t('admin.noGroupGrants')}
          />
        </div>
      )}

      <DeleteConfirmModal
        isOpen={revoking !== null}
        onClose={() => setRevoking(null)}
        onConfirm={() => void confirmRevoke()}
        title={t('admin.revokeGrantTitle')}
        message={t('admin.revokeGrantMessage', {
          name: revokingLabel ?? '',
          user: user.name ?? user.email,
        })}
        warning={
          vehicleGrants.length + groupGrants.length === 1
            ? t('admin.revokeGrantLastWarning')
            : undefined
        }
        confirmLabel={t('admin.revokeGrantConfirm')}
        cancelLabel={t('common.cancel')}
        isLoading={revokeVehicle.isPending || revokeGroup.isPending}
      />
    </Card>
  );
}
