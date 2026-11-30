import { LoadingState } from '@routly/ui';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { FolderTree, Plus, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/app/dashboard/components';
import {
  Button,
  Card,
  DeleteConfirmModal,
  EmptyState,
  PageBody,
  PageHeader,
  PageShell,
} from '@/components/ui';
import type { GroupFormData } from '@/components/vehicles/validation';
import {
  useCreateGroup,
  useCrudPage,
  useDeleteGroup,
  useGroup,
  useGroupsTree,
  useUpdateGroup,
} from '@/hooks';
import type { GroupResponse, GroupTreeNode } from '@/lib/api/groups';
import { loadFailed } from '@/lib/loadFailed';
import { GroupModal, GroupTreeItem } from './components';

function findGroup(nodes: GroupTreeNode[], id: string): GroupTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findGroup(node.children, id);
    if (found) return found;
  }
  return undefined;
}

export default function GroupsPage() {
  const { t } = useTranslation();
  const crud = useCrudPage<GroupTreeNode>();

  // Fetch groups tree
  const treeQuery = useGroupsTree();
  const { data: treeData, isLoading, isFetching, refetch } = treeQuery;

  // A link to a group's properties (?edit=<id>) opens them once the tree is in,
  // then leaves the address, so closing or saving does not open them again.
  const { edit } = useSearch({ from: '/_authenticated/dashboard/vehicles/groups' });
  const navigate = useNavigate({ from: '/dashboard/vehicles/groups' });
  const linked = edit ? findGroup(treeData?.tree ?? [], edit) : undefined;
  const { openEdit } = crud;
  useEffect(() => {
    if (!linked) return;
    openEdit(linked);
    navigate({ search: {}, replace: true });
  }, [linked, openEdit, navigate]);

  // Fetch single group for editing
  const { data: editingGroup } = useGroup(crud.editing?.id);

  // Mutations
  const createMutation = useCreateGroup();
  const updateMutation = useUpdateGroup();
  const deleteMutation = useDeleteGroup();

  const submit = (formData: GroupFormData) => {
    const data = {
      name: formData.name,
      description: formData.description || null,
      parentId: formData.parentId || null,
    };
    return crud.save(
      (group) =>
        group
          ? updateMutation.mutateAsync({ id: group.id, data })
          : createMutation.mutateAsync(data),
      crud.editing
        ? { success: t('vehicles.groupUpdated'), failure: t('vehicles.groupUpdateFailed') }
        : { success: t('vehicles.groupCreated'), failure: t('vehicles.groupCreateFailed') }
    );
  };

  const remove = () =>
    crud.confirmDelete((group) => deleteMutation.mutateAsync(group.id), {
      success: t('vehicles.groupDeleted'),
      failure: t('vehicles.groupDeleteFailed'),
    });

  const tree = treeData?.tree ?? [];
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('vehicles.groupsTitle')}
          description={t('vehicles.groupsSubtitle')}
          backTo="/dashboard/vehicles/manage"
          backLabel={t('vehicles.backToManage')}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => refetch()}
                aria-label={t('vehicles.refreshGroups')}
              >
                <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button onClick={crud.openCreate}>
                <Plus className="w-4 h-4" />
                {t('vehicles.addGroup')}
              </Button>
            </>
          }
        />

        <Card className="gap-0">
          {isLoading ? (
            <LoadingState label={t('vehicles.loadingGroups')} className="min-h-40" />
          ) : loadFailed(treeQuery) ? (
            <ListError onRetry={() => refetch()} />
          ) : tree.length === 0 ? (
            <EmptyState
              icon={FolderTree}
              title={t('vehicles.noGroupsTitle')}
              description={t('vehicles.noGroupsHint')}
              action={
                <Button onClick={crud.openCreate}>
                  <Plus className="h-4 w-4" />
                  {t('vehicles.addGroup')}
                </Button>
              }
              className="border-0"
            />
          ) : (
            <div className="py-2">
              {tree.map((node) => (
                <GroupTreeItem
                  key={node.id}
                  node={node}
                  level={0}
                  nested={tree.some((group) => group.children?.length)}
                  onEdit={crud.openEdit}
                  onDelete={crud.askDelete}
                />
              ))}
            </div>
          )}
        </Card>
      </PageBody>

      <GroupModal
        isOpen={crud.isFormOpen}
        onClose={crud.closeForm}
        isEditing={!!crud.editing}
        group={editingGroup as GroupResponse | undefined}
        onSubmit={submit}
        isLoading={isSubmitting}
      />

      <DeleteConfirmModal
        isOpen={!!crud.deleting}
        onClose={crud.cancelDelete}
        onConfirm={remove}
        title={t('vehicles.deleteGroup')}
        message={t('vehicles.groupDeleteMessage', { name: crud.deleting?.name })}
        isLoading={deleteMutation.isPending}
      />
    </PageShell>
  );
}
