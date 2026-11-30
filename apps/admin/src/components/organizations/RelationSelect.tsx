import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';

/**
 * Radix's Select has no value for "nothing chosen" — an empty string is how it
 * marks the placeholder — so unassigned needs a sentinel of its own.
 */
const NONE = '__none__';

export function RelationSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: { id: string; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || NONE}
        onValueChange={(next) => onChange(next === NONE ? '' : next)}
        disabled={options.length === 0}
      >
        <SelectTrigger id={id}>
          <SelectValue placeholder={options.length === 0 ? 'None defined' : 'Unassigned'} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Unassigned</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
