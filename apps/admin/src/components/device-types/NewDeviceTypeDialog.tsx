import { Input, Label } from '@routly/ui';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { FormModal } from '@/components/ui/FormModal';
import { useCreateDeviceType } from '@/hooks/useDeviceTypes';

interface NewDeviceTypeDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}

const EMPTY = { vendor: '', model: '', protocol: '' };

/** A new catalogue type starts with no properties; they are added in the editor after. */
export function NewDeviceTypeDialog({ open, onClose, onCreated }: NewDeviceTypeDialogProps) {
  const create = useCreateDeviceType();
  const [fields, setFields] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setFields({ ...fields, [key]: event.target.value });

  const close = () => {
    setFields(EMPTY);
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const type = await create.mutateAsync({
        vendor: fields.vendor,
        model: fields.model,
        protocol: fields.protocol || null,
      });
      toast.success('Device type added', { description: `${type.vendor} ${type.model}` });
      onCreated(type.id);
      close();
    } catch (error) {
      toast.error('Could not add the type', {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <FormModal
      open={open}
      onClose={close}
      title="New device type"
      description="Vendor and model must be unique. The type starts with no properties."
      onSubmit={submit}
      submitLabel="Add type"
      isPending={create.isPending}
      submitDisabled={!fields.vendor.trim() || !fields.model.trim()}
      className="max-w-md"
    >
      <div className="space-y-1.5">
        <Label htmlFor="device-type-vendor">Vendor</Label>
        <Input id="device-type-vendor" value={fields.vendor} onChange={set('vendor')} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="device-type-model">Model</Label>
        <Input id="device-type-model" value={fields.model} onChange={set('model')} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="device-type-protocol">Protocol</Label>
        <Input
          id="device-type-protocol"
          value={fields.protocol}
          placeholder="teltonika"
          onChange={set('protocol')}
        />
      </div>
    </FormModal>
  );
}
