import { Button, Card, Table, TableBody, TableHead, TableHeader, TableRow } from '@routly/ui';
import { Plus, Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { type DeviceType, type PropertyDef, useUpdateDeviceType } from '@/hooks/useDeviceTypes';
import { PropertyRow } from './PropertyRow';
import { defaultText, parseDefault } from './propertyDefaults';
import { describeSaveError } from './saveError';

const BLANK: PropertyDef = { key: '', label: '', type: 'string', required: false };

/**
 * The properties a device of this type carries. Saving applies to every
 * device of the type: a property taken out stops being shown on them, and a
 * newly required one is asked for on a device's next save.
 */
export function PropertySchemaEditor({ type }: { type: DeviceType }) {
  const update = useUpdateDeviceType();
  const [rows, setRows] = useState<PropertyDef[]>(type.propertySchema);
  const [dirty, setDirty] = useState(false);

  const change = (next: PropertyDef[]) => {
    setRows(next);
    setDirty(true);
  };

  const save = async () => {
    try {
      const propertySchema = rows.map((row) => ({
        ...row,
        default: parseDefault(row.type, defaultText(row)),
      }));
      await update.mutateAsync({ id: type.id, body: { propertySchema } });
      setDirty(false);
      toast.success('Property schema saved', {
        description: `Every ${type.vendor} ${type.model} now carries these properties.`,
      });
    } catch (error) {
      toast.error('Could not save the schema', { description: describeSaveError(error) });
    }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {type.vendor} {type.model}
          </h2>
          <p className="text-xs text-muted-foreground">
            Protocol {type.protocol ?? '—'} · {rows.length} properties
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => change([...rows, { ...BLANK }])}>
            <Plus />
            Add property
          </Button>
          <Button type="button" onClick={save} disabled={!dirty || update.isPending}>
            <Save />
            Save
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          No properties yet. A device of this type carries only its identifiers until some are
          added.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Key</TableHead>
              <TableHead>Label</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Required</TableHead>
              <TableHead>Unit / options</TableHead>
              <TableHead>Default</TableHead>
              <TableHead>Help</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((def, index) => (
              <PropertyRow
                // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity until a key is typed
                key={index}
                def={def}
                onChange={(next) => change(rows.map((row, at) => (at === index ? next : row)))}
                onRemove={() => change(rows.filter((_, at) => at !== index))}
              />
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
