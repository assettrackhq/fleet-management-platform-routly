import { zodResolver } from '@hookform/resolvers/zod';
import type { ParseKeys } from 'i18next';
import { Loader2, X } from 'lucide-react';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Input, Label, SELECT_CONTROL, TEXTAREA_CONTROL } from '@/components/ui';
import { type GroupFormData, groupFormSchema } from '@/components/vehicles/validation';
import { useGroupsTree } from '@/hooks';
import type { GroupResponse, GroupTreeNode } from '@/lib/api/groups';

interface GroupFormProps {
  group?: GroupResponse;
  onSubmit: (data: GroupFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

function flattenTree(nodes: GroupTreeNode[], level = 0): Array<GroupTreeNode & { level: number }> {
  const result: Array<GroupTreeNode & { level: number }> = [];
  for (const node of nodes) {
    result.push({ ...node, level });
    if (node.children?.length) {
      result.push(...flattenTree(node.children, level + 1));
    }
  }
  return result;
}

export function GroupForm({ group, onSubmit, onCancel, isLoading }: GroupFormProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const { data: treeData, isLoading: groupsLoading } = useGroupsTree();

  // Filter out the current group and its descendants from parent options
  const availableParents = treeData?.tree
    ? flattenTree(treeData.tree).filter((g) => g.id !== group?.id)
    : [];

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<GroupFormData>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: {
      name: group?.name ?? '',
      description: group?.description ?? '',
      parentId: group?.parentId ?? '',
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Label htmlFor={`${fieldId}-name`} className="block mb-1">
          {t('common.name')} <span className="text-error">*</span>
        </Label>
        <Input
          id={`${fieldId}-name`}
          className="w-full"
          type="text"
          {...register('name')}
          placeholder={t('vehicles.groupNamePlaceholder')}
        />
        {errors.name && (
          <p className="mt-1 text-sm text-error">{t(errors.name.message as ParseKeys)}</p>
        )}
      </div>

      <div>
        <Label htmlFor={`${fieldId}-description`} className="block mb-1">
          {t('common.description')}
        </Label>
        <textarea
          id={`${fieldId}-description`}
          {...register('description')}
          rows={3}
          className={TEXTAREA_CONTROL}
          placeholder={t('vehicles.descriptionPlaceholder')}
        />
        {errors.description && (
          <p className="mt-1 text-sm text-error">{t(errors.description.message as ParseKeys)}</p>
        )}
      </div>

      <div>
        <Label htmlFor={`${fieldId}-parent`} className="block mb-1">
          {t('vehicles.parentGroup')}
        </Label>
        {groupsLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">{t('vehicles.loadingGroups')}</span>
          </div>
        ) : (
          <select id={`${fieldId}-parent`} {...register('parentId')} className={SELECT_CONTROL}>
            <option value="">{t('vehicles.noParent')}</option>
            {availableParents.map((g) => (
              <option key={g.id} value={g.id}>
                {'  '.repeat(g.level)}
                {g.level > 0 ? '└ ' : ''}
                {g.name}
              </option>
            ))}
          </select>
        )}
        {errors.parentId && (
          <p className="mt-1 text-sm text-error">{t(errors.parentId.message as ParseKeys)}</p>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <Button variant="ghost" type="button" onClick={onCancel} disabled={isLoading}>
          <X className="w-4 h-4" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isLoading || !isDirty}>
          {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
          {group ? t('common.saveChanges') : t('vehicles.createGroup')}
        </Button>
      </div>
    </form>
  );
}
