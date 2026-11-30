import { FieldRow, FieldSection } from '@routly/ui';
import type { RecordSection } from './types';

/** A record's Home fields: its sections, each a collapsible list of label and value. */
export function RecordFields({ sections }: { sections: RecordSection[] }) {
  return sections.map((section) => (
    <FieldSection key={section.title} title={section.title} defaultOpen={section.defaultOpen}>
      {section.fields.map((field) => (
        <FieldRow key={field.label} label={field.label} wide={field.wide}>
          {field.value}
        </FieldRow>
      ))}
    </FieldSection>
  ));
}
