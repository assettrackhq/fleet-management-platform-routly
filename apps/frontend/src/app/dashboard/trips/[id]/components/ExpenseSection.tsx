import type { ParseKeys } from 'i18next';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, DeleteConfirmModal, Input, SELECT_CONTROL } from '@/components/ui';
import type { CreateExpenseInput, ExpenseType, TripExpense } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { EXPENSE_TYPE_COLORS, EXPENSE_TYPE_LABELS } from '../../types';

const CENTS = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

/** An expense in its own currency; a code Intl does not know is shown beside the number. */
function formatMoney(amount: number, currency: string): string {
  try {
    return formatNumber(amount, { style: 'currency', currency });
  } catch {
    return `${formatNumber(amount, CENTS)} ${currency}`;
  }
}

/**
 * The currency every expense on the trip shares, or undefined when they differ.
 * The API sums amounts without converting, so a mixed total has no honest
 * symbol — it is shown as a bare number rather than in a currency it is not.
 */
function sharedCurrency(expenses: TripExpense[]): string | undefined {
  const [first, ...rest] = expenses.map((e) => e.currency);
  return first && rest.every((c) => c === first) ? first : undefined;
}

function formatTotal(amount: number, currency: string | undefined): string {
  return currency ? formatMoney(amount, currency) : formatNumber(amount, CENTS);
}

interface ExpenseSectionProps {
  expenses: TripExpense[];
  totalExpenses: number;
  reimbursement?: number | null;
  onAdd: (data: CreateExpenseInput) => Promise<void>;
  onDelete: (expenseId: string) => Promise<void>;
  isLoading: boolean;
}

export function ExpenseSection({
  expenses,
  totalExpenses,
  reimbursement,
  onAdd,
  onDelete,
  isLoading,
}: ExpenseSectionProps) {
  const { t } = useTranslation();
  const currency = sharedCurrency(expenses);
  const [showForm, setShowForm] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<CreateExpenseInput>({
    type: 'TOLL',
    amount: 0,
    currency: currency ?? 'USD',
    description: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAdd(formData);
    setFormData({ type: 'TOLL', amount: 0, currency: formData.currency, description: '' });
    setShowForm(false);
  };

  const confirmDelete = async () => {
    if (!deletingId) return;
    await onDelete(deletingId);
    setDeletingId(null);
  };

  return (
    <Card className="p-4 gap-0">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">{t('trips.expenses')}</h3>
        <Button
          size="sm"
          className="flex items-center gap-1"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus className="w-4 h-4" />
          {t('common.add')}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-4 p-3 bg-secondary rounded-md space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as ExpenseType })}
              className={SELECT_CONTROL}
            >
              {(Object.entries(EXPENSE_TYPE_LABELS) as [ExpenseType, ParseKeys][]).map(([v, k]) => (
                <option key={v} value={v}>
                  {t(k)}
                </option>
              ))}
            </select>
            <Input
              type="number"
              step="0.01"
              value={formData.amount || ''}
              onChange={(e) =>
                setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })
              }
              placeholder={t('trips.amount')}
              required
            />
          </div>
          <Input
            className="w-full"
            type="text"
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={t('trips.expenseDescription')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setShowForm(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" type="submit" disabled={isLoading || formData.amount <= 0}>
              {t('trips.addExpense')}
            </Button>
          </div>
        </form>
      )}

      {expenses.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('trips.noExpenses')}</p>
      ) : (
        <div className="space-y-2">
          {expenses.map((exp) => (
            <div
              key={exp.id}
              className="flex items-center justify-between p-2 bg-secondary rounded-md"
            >
              <div className="flex items-center gap-3">
                <Badge className={EXPENSE_TYPE_COLORS[exp.type]}>
                  {t(EXPENSE_TYPE_LABELS[exp.type])}
                </Badge>
                <span className="text-sm">{exp.description || '—'}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium">{formatMoney(exp.amount, exp.currency)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeletingId(exp.id)}
                  disabled={isLoading}
                  aria-label={t('trips.deleteExpense')}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-border space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">{t('trips.totalExpenses')}</span>
          <span className="font-semibold">{formatTotal(totalExpenses, currency)}</span>
        </div>
        {reimbursement !== null && reimbursement !== undefined && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('trips.mileageReimbursement')}</span>
            <span className="font-semibold text-success">
              {formatTotal(reimbursement, currency)}
            </span>
          </div>
        )}
      </div>

      <DeleteConfirmModal
        isOpen={deletingId !== null}
        onClose={() => setDeletingId(null)}
        onConfirm={() => void confirmDelete()}
        title={t('trips.deleteExpense')}
        message={t('trips.deleteExpenseMessage')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        isLoading={isLoading}
      />
    </Card>
  );
}
