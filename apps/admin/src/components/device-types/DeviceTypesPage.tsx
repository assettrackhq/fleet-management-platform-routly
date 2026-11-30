import { Button, Card, cn } from '@routly/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { useDeviceTypes } from '@/hooks/useDeviceTypes';
import { NewDeviceTypeDialog } from './NewDeviceTypeDialog';
import { PropertySchemaEditor } from './PropertySchemaEditor';
import { SensorTemplateEditor } from './SensorTemplateEditor';

/**
 * The device type catalogue (#109): the kinds of tracker every organization's
 * devices are typed from, and the properties each kind carries. A device
 * given a type gets these properties empty, defaults aside; nothing is copied
 * from a preset.
 */
export function DeviceTypesPage() {
  const { data: types, isLoading, error } = useDeviceTypes();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (isLoading) return <LoadingState />;
  if (error || !types) return <ErrorState title="Could not load the device types" />;

  const selected = types.find((type) => type.id === selectedId) ?? types[0];

  return (
    <>
      <PageHeader
        title="Device types"
        description="The tracker catalogue, and the properties a device of each type carries."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus />
            New type
          </Button>
        }
      />

      {types.length === 0 ? (
        <EmptyState title="No device types" description="Add the first one." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
          <Card className="h-fit p-1">
            <ul aria-label="Device types">
              {types.map((type) => (
                <li key={type.id}>
                  <button
                    type="button"
                    aria-current={type.id === selected?.id}
                    onClick={() => setSelectedId(type.id)}
                    className={cn(
                      'flex min-h-11 w-full flex-col items-start rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-secondary',
                      type.id === selected?.id && 'bg-secondary'
                    )}
                  >
                    <span className="font-medium text-foreground">
                      {type.vendor} {type.model}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {type.propertySchema.length} properties
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          {selected ? (
            <div className="min-w-0 space-y-4">
              <PropertySchemaEditor key={selected.id} type={selected} />
              <SensorTemplateEditor key={`template-${selected.id}`} type={selected} />
            </div>
          ) : null}
        </div>
      )}

      <NewDeviceTypeDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={setSelectedId}
      />
    </>
  );
}
