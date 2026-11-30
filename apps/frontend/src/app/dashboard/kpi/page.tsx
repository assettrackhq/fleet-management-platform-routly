import { Check, Pencil, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, PageBody, PageHeader, PageShell, Spinner } from '@/components/ui';
import { CardBuilderDialog } from './components/CardBuilder/CardBuilderDialog';
import { CardGrid } from './components/CardGrid';
import { PresetMenu } from './components/PresetMenu';
import { buildStarterBoard } from './starterBoard';
import type { CardConfig } from './types';
import { useEditMode } from './useEditMode';
import { useKpiBoard } from './useKpiBoard';
import { generateId } from './utils';

export default function KpiPage() {
  const { t } = useTranslation();
  const { cards, canConfigure, isLoading, saveCards, migrateLocalBoard } = useKpiBoard();
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CardConfig | undefined>();

  // A board written before the server knew about boards is pushed up once, on
  // the first load that finds the server side empty.
  useEffect(() => {
    void migrateLocalBoard();
  }, [migrateLocalBoard]);

  const persistCards = useCallback((next: CardConfig[]) => saveCards(next), [saveCards]);

  const editMode = useEditMode({ cards, onSave: persistCards });

  const handleAdd = () => {
    setEditingCard(undefined);
    setIsBuilderOpen(true);
  };

  const handleEdit = (config: CardConfig) => {
    setEditingCard(config);
    setIsBuilderOpen(true);
  };

  const handleDuplicate = (config: CardConfig) => {
    const now = new Date().toISOString();
    const duplicate: CardConfig = {
      ...config,
      id: generateId(),
      title: t('kpiBuilder.duplicateTitle', { title: config.title }),
      createdAt: now,
      updatedAt: now,
      gridPosition: undefined,
    };
    persistCards([...cards, duplicate]);
  };

  const handleDelete = (id: string) => {
    persistCards(cards.filter((c) => c.id !== id));
  };

  const handleToggleActive = (config: CardConfig) => {
    persistCards(
      cards.map((c) => (c.id === config.id ? { ...c, isActive: c.isActive === false } : c))
    );
  };

  const handleSave = (config: CardConfig) => {
    if (editingCard) {
      persistCards(cards.map((c) => (c.id === config.id ? config : c)));
    } else {
      persistCards([...cards, config]);
    }
  };

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('kpiBuilder.title')}
          description={t('common.totalCount', { count: cards.length })}
          actions={
            editMode.isEditMode ? (
              <EditModeControls onSave={editMode.save} onCancel={editMode.cancel} />
            ) : (
              <>
                {/* Rearranging needs something to rearrange; the presets are
                    most wanted on an empty board, so they stay either way. */}
                {cards.length > 0 && (
                  <Button variant="ghost" onClick={editMode.enter}>
                    <Pencil className="h-4 w-4" />
                    {t('kpiBuilder.editLayout')}
                  </Button>
                )}
                <PresetMenu onAdd={(card) => persistCards([...cards, card])} />
                <Button onClick={handleAdd}>
                  <Plus className="h-4 w-4" />
                  {t('kpiBuilder.addCard')}
                </Button>
              </>
            )
          }
        />

        {isLoading && cards.length === 0 ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : (
          <CardGrid
            cards={cards}
            isEditMode={editMode.isEditMode}
            pendingLayout={editMode.pendingLayout}
            onLayoutChange={editMode.updateLayout}
            onAdd={handleAdd}
            onStart={() => persistCards(buildStarterBoard(t))}
            onEdit={handleEdit}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onToggleActive={canConfigure ? handleToggleActive : undefined}
          />
        )}
      </PageBody>

      <CardBuilderDialog
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        onSave={handleSave}
        initial={editingCard}
      />
    </PageShell>
  );
}

function EditModeControls({ onSave, onCancel }: { onSave: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="text-sm text-muted-foreground mr-2">{t('kpiBuilder.editingLayout')}</span>
      <Button variant="ghost" className="flex items-center gap-1.5" onClick={onCancel}>
        <X className="w-4 h-4" />
        {t('common.cancel')}
      </Button>
      <Button className="flex items-center gap-1.5" onClick={onSave}>
        <Check className="w-4 h-4" />
        {t('kpiBuilder.saveLayout')}
      </Button>
    </>
  );
}
