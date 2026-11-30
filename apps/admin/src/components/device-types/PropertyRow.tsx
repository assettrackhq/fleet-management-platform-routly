import { Button, Checkbox, Input, SELECT_CONTROL, TableCell, TableRow } from '@routly/ui';
import { Trash2 } from 'lucide-react';
import type { PropertyDef } from '@/hooks/useDeviceTypes';
import { defaultText } from './propertyDefaults';

const TYPES: PropertyDef['type'][] = ['string', 'number', 'boolean', 'enum', 'secret'];

interface PropertyRowProps {
  def: PropertyDef;
  onChange: (def: PropertyDef) => void;
  onRemove: () => void;
}

/**
 * One property a device of the type carries, edited in place. Options mean
 * something only for an enum and a default never for a secret, so those
 * inputs are left out where they would mean nothing.
 */
export function PropertyRow({ def, onChange, onRemove }: PropertyRowProps) {
  const set = (patch: Partial<PropertyDef>) => onChange({ ...def, ...patch });
  const name = def.key || 'new property';

  return (
    <TableRow>
      <TableCell>
        <Input
          aria-label={`Key of ${name}`}
          value={def.key}
          placeholder="apn"
          className="font-mono"
          onChange={(event) => set({ key: event.target.value })}
        />
      </TableCell>
      <TableCell>
        <Input
          aria-label={`Label of ${name}`}
          value={def.label}
          placeholder="APN"
          onChange={(event) => set({ label: event.target.value })}
        />
      </TableCell>
      <TableCell>
        <select
          aria-label={`Type of ${name}`}
          className={SELECT_CONTROL}
          value={def.type}
          onChange={(event) => set({ type: event.target.value as PropertyDef['type'] })}
        >
          {TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </TableCell>
      <TableCell>
        <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={def.required}
            onChange={(event) => set({ required: event.target.checked })}
          />
          required
        </label>
      </TableCell>
      <TableCell>
        {def.type === 'enum' ? (
          <Input
            aria-label={`Options of ${name}`}
            value={(def.options ?? []).join(', ')}
            placeholder="eco, tracking"
            onChange={(event) =>
              set({
                options: event.target.value
                  .split(',')
                  .map((part) => part.trim())
                  .filter(Boolean),
              })
            }
          />
        ) : (
          <Input
            aria-label={`Unit of ${name}`}
            value={def.unit ?? ''}
            placeholder="unit"
            onChange={(event) => set({ unit: event.target.value || undefined })}
          />
        )}
      </TableCell>
      <TableCell>
        {def.type === 'secret' ? null : (
          <Input
            aria-label={`Default of ${name}`}
            value={defaultText(def)}
            placeholder="default"
            // Kept as typed while editing ("1." on its way to "1.5"); typed on save.
            onChange={(event) => set({ default: event.target.value || undefined })}
          />
        )}
      </TableCell>
      <TableCell>
        <Input
          aria-label={`Help for ${name}`}
          value={def.help ?? ''}
          placeholder="One line under the field"
          onChange={(event) => set({ help: event.target.value || undefined })}
        />
      </TableCell>
      <TableCell>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </TableCell>
    </TableRow>
  );
}
