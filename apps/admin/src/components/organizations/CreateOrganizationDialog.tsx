import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@routly/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormModal } from '@/components/ui/FormModal';
import { useCreateOrganization } from '@/hooks/useOrganizations';
import { usePartners } from '@/hooks/usePartners';

interface CreateOrganizationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Radix's Select has no value for "nothing chosen", so direct needs its own. */
const DIRECT = '__direct__';

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}

export function CreateOrganizationDialog({ open, onOpenChange }: CreateOrganizationDialogProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [partnerId, setPartnerId] = useState('');

  const createOrganization = useCreateOrganization();
  const { data: partners } = usePartners();

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(generateSlug(value));
    }
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !slug.trim()) {
      toast.error('Validation Error', { description: 'Name and slug are required' });
      return;
    }

    try {
      await createOrganization.mutateAsync({ name, slug, partnerId: partnerId || null });
      toast.success('Organization created', {
        description: `${name} has been created successfully.`,
      });
      onOpenChange(false);
      setName('');
      setSlug('');
      setSlugTouched(false);
      setPartnerId('');
    } catch (error) {
      toast.error('Error', {
        description: error instanceof Error ? error.message : 'Failed to create organization',
      });
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setName('');
    setSlug('');
    setSlugTouched(false);
    setPartnerId('');
  };

  return (
    <FormModal
      open={open}
      onClose={handleClose}
      title="Create Organization"
      description="Add a new organization to the platform. Organizations are isolated environments for client data."
      onSubmit={handleSubmit}
      submitLabel="Create Organization"
      isPending={createOrganization.isPending}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Organization Name</Label>
        <Input
          id="name"
          placeholder="Acme Corp"
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          disabled={createOrganization.isPending}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="slug">Slug</Label>
        <Input
          id="slug"
          placeholder="acme-corp"
          value={slug}
          onChange={(e) => handleSlugChange(e.target.value)}
          disabled={createOrganization.isPending}
        />
        <p className="text-xs text-muted-foreground">
          URL-friendly identifier. Only lowercase letters, numbers, and hyphens.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="org-partner">Partner</Label>
        <Select
          value={partnerId || DIRECT}
          onValueChange={(value) => setPartnerId(value === DIRECT ? '' : value)}
        >
          <SelectTrigger id="org-partner">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DIRECT}>Direct — no partner</SelectItem>
            {(partners?.data ?? []).map((partner) => (
              <SelectItem key={partner.id} value={partner.id}>
                {partner.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Who sold them their fleet. A device can only be allocated from the pool of the partner
          this organization belongs to.
        </p>
      </div>
    </FormModal>
  );
}
