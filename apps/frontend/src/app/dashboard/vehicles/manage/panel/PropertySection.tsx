import { zodResolver } from '@hookform/resolvers/zod';
import { RoutlyApiError } from '@routly/sdk';
import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { FormProvider, type Resolver, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge, Button } from '@/components/ui';
import {
  toVehiclePatch,
  type VehicleFormData,
  vehicleFormSchema,
} from '@/components/vehicles/validation';
import type { VehicleInput } from '@/lib/api';
import { sectionAnchor } from './types';

interface SectionHeadingProps {
  id: string;
  title: string;
  adminOnly?: boolean;
  dirty?: boolean;
}

function SectionHeading({ id, title, adminOnly, dirty }: SectionHeadingProps) {
  const { t } = useTranslation();
  return (
    <header className="mb-3 flex items-center gap-2">
      <h3 id={`${sectionAnchor(id)}-title`} className="text-sm font-semibold text-foreground">
        {title}
      </h3>
      {adminOnly && <Badge variant="outline">{t('unitProps.sections.adminOnly')}</Badge>}
      {dirty && (
        <span className="ml-auto flex items-center gap-1.5 text-xs text-warning">
          <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
          {t('unitProps.section.unsaved')}
        </span>
      )}
    </header>
  );
}

interface SectionFrameProps extends Omit<SectionHeadingProps, 'dirty'> {
  children: ReactNode;
}

/** The frame every section draws: the anchor the index jumps to, the heading, the content. */
export function SectionShell({ children, ...heading }: SectionFrameProps & { dirty?: boolean }) {
  return (
    <section
      id={sectionAnchor(heading.id)}
      aria-labelledby={`${sectionAnchor(heading.id)}-title`}
      className="scroll-mt-14 border-b border-border px-5 py-4 last:border-b-0"
    >
      <SectionHeading {...heading} />
      {children}
    </section>
  );
}

/** A section that shows rather than edits: no form, no Save. */
export function ReadOnlySection(props: SectionFrameProps) {
  return <SectionShell {...props} />;
}

/** Cancel and Save, shown while a section has unsaved changes. */
export function SectionActions({ onCancel, busy }: { onCancel: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="mt-4 flex justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
        {t('unitProps.section.cancel')}
      </Button>
      <Button type="submit" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        {t('unitProps.section.save')}
      </Button>
    </div>
  );
}

interface EditableSectionProps extends SectionFrameProps {
  /** What the section edits now, in form shape (days for dates, '' for unset). */
  values: Partial<VehicleFormData>;
  /** Sends the section's own fields; resolves when saved. */
  onSave: (patch: Partial<VehicleInput>) => Promise<unknown>;
  /** Drawn under the form, inside the section: a part saved its own way. */
  after?: ReactNode;
}

/**
 * One section of the unit's properties, saved on its own.
 *
 * It validates only its own fields (the full schema picked down to the keys it
 * was given), shows that it has unsaved changes, and sends only the fields
 * changed in it, so saving the profile never rewrites the device. The form follows `values`:
 * once a save lands and the vehicle is read back, the section is clean again.
 */
export function EditableSection({
  values,
  onSave,
  children,
  after,
  ...heading
}: EditableSectionProps) {
  const { t } = useTranslation();
  const keys = Object.fromEntries(Object.keys(values).map((key) => [key, true]));
  const schema = vehicleFormSchema.pick(keys as never);
  const form = useForm<VehicleFormData>({
    resolver: zodResolver(schema) as unknown as Resolver<VehicleFormData>,
    values: values as VehicleFormData,
    resetOptions: { keepDirtyValues: false },
  });
  const { isDirty, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (data) => {
    // Only what was touched: a field the reader left alone is not theirs to
    // overwrite, should the vehicle have changed since the panel opened.
    const sent = Object.fromEntries(
      Object.keys(form.formState.dirtyFields).map((key) => [
        key,
        data[key as keyof VehicleFormData],
      ])
    ) as Partial<VehicleFormData>;
    try {
      await onSave(toVehiclePatch(sent));
      form.reset(data);
      toast.success(t('unitProps.section.saved'));
    } catch (error) {
      if (error instanceof RoutlyApiError) {
        const errors = (error.problem as { errors?: { field: string; message: string }[] }).errors;
        if (errors?.length) {
          for (const entry of errors)
            form.setError(entry.field as never, { message: entry.message });
          return;
        }
      }
      toast.error(t('unitProps.section.failed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  });

  return (
    <SectionShell {...heading} dirty={isDirty}>
      <FormProvider {...form}>
        <form onSubmit={submit} noValidate>
          <div className="grid gap-3 @lg:grid-cols-2">{children}</div>
          {isDirty && <SectionActions onCancel={() => form.reset()} busy={isSubmitting} />}
        </form>
      </FormProvider>
      {after}
    </SectionShell>
  );
}
