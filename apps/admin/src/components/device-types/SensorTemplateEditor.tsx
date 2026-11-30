import { Button, Card, TEXTAREA_CONTROL } from '@routly/ui';
import { Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { type DeviceType, useUpdateDeviceType } from '@/hooks/useDeviceTypes';
import { describeSaveError } from './saveError';

const EXAMPLE = `[
  { "type": "ignition", "name": "ignition", "parameter": "engine.ignition.status" },
  { "type": "rpm", "name": "rpm", "parameter": "can.engine.rpm", "validator": "ignition" }
]`;

/**
 * The sensors a unit with this type's device can be given in one step (#110),
 * as JSON: the same fields as a unit's sensor, with the validator named.
 * Applying copies them onto the unit; edits on either side stay on that side.
 */
export function SensorTemplateEditor({ type }: { type: DeviceType }) {
  const update = useUpdateDeviceType();
  const [text, setText] = useState(() =>
    type.sensorTemplate.length ? JSON.stringify(type.sensorTemplate, null, 2) : ''
  );
  const [dirty, setDirty] = useState(false);

  const save = async () => {
    let sensorTemplate: DeviceType['sensorTemplate'];
    try {
      sensorTemplate = text.trim() ? JSON.parse(text) : [];
    } catch {
      toast.error('The template is not valid JSON');
      return;
    }
    try {
      await update.mutateAsync({ id: type.id, body: { sensorTemplate } });
      setDirty(false);
      toast.success('Sensor template saved', {
        description: 'Units already given it keep the sensors they have.',
      });
    } catch (error) {
      toast.error('Could not save the template', { description: describeSaveError(error) });
    }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Sensor template</h2>
          <p className="text-xs text-muted-foreground">
            {type.sensorTemplate.length} sensors · applied from a unit's Sensors section
          </p>
        </div>
        <Button type="button" onClick={save} disabled={!dirty || update.isPending}>
          <Save />
          Save
        </Button>
      </div>
      <div className="p-4">
        <label htmlFor={`template-${type.id}`} className="sr-only">
          Sensor template JSON
        </label>
        <textarea
          id={`template-${type.id}`}
          rows={10}
          spellCheck={false}
          value={text}
          placeholder={EXAMPLE}
          onChange={(event) => {
            setText(event.target.value);
            setDirty(true);
          }}
          className={`${TEXTAREA_CONTROL} font-mono text-xs`}
        />
      </div>
    </Card>
  );
}
