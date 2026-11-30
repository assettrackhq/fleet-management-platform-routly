import {
  MAX_MESSAGE_FILTERS,
  MESSAGE_FILTER_OPERATORS,
  type MessageFilterOperator,
} from '@routly/shared';
import { Plus, X } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { EMPTY_ROW, type FilterRow } from './logQuery';

const OPERATOR_SIGN: Record<MessageFilterOperator, string> = {
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤',
  eq: '=',
};

interface FilterRowsProps {
  rows: FilterRow[];
  onChange: (rows: FilterRow[]) => void;
  /** Suggestions for the key field: channels and raw parameter names. */
  keys: string[];
}

/** "parameter · condition · value", up to five rows, all of which must hold. */
export function FilterRows({ rows, onChange, keys }: FilterRowsProps) {
  const { t } = useTranslation();
  const listId = useId();
  const set = (index: number, patch: Partial<FilterRow>) =>
    onChange(rows.map((row, at) => (at === index ? { ...row, ...patch } : row)));

  return (
    <div className="space-y-2">
      <datalist id={listId}>
        {keys.map((key) => (
          <option key={key} value={key} />
        ))}
      </datalist>
      {rows.map((row, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity but their place.
        <div key={index} className="flex flex-wrap items-center gap-2">
          <Input
            list={listId}
            value={row.key}
            onChange={(event) => set(index, { key: event.target.value })}
            placeholder={t('vehiclePage.log.key')}
            aria-label={t('vehiclePage.log.key')}
            className="w-56 font-mono text-xs"
          />
          <Select
            value={row.op}
            onValueChange={(op) => set(index, { op: op as MessageFilterOperator })}
          >
            <SelectTrigger className="w-20" aria-label={t('vehiclePage.log.operator')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MESSAGE_FILTER_OPERATORS.map((op) => (
                <SelectItem key={op} value={op}>
                  {OPERATOR_SIGN[op]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="number"
            inputMode="decimal"
            value={row.value}
            onChange={(event) => set(index, { value: event.target.value })}
            placeholder={t('vehiclePage.log.value')}
            aria-label={t('vehiclePage.log.value')}
            className="w-28"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onChange(rows.filter((_, at) => at !== index))}
            aria-label={t('vehiclePage.log.removeFilter')}
          >
            <X />
          </Button>
        </div>
      ))}
      {rows.length < MAX_MESSAGE_FILTERS ? (
        <Button variant="ghost" size="sm" onClick={() => onChange([...rows, EMPTY_ROW])}>
          <Plus />
          {t('vehiclePage.log.addFilter')}
        </Button>
      ) : null}
    </div>
  );
}
