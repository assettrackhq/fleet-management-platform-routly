import { server } from '@routly/mocks/node';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import {
  duplicateReportTemplate,
  getReportTemplate,
  getReportTemplates,
} from '@/lib/api/reportTemplates';
import { createWrapper } from '@/test/utils';
import { TemplateForm } from '../TemplateForm';
import { templateColumns } from '../templateColumns';

vi.hoisted(() => {
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(
        typeof input === 'string' && input.startsWith('/')
          ? new URL(input, 'http://localhost')
          : input,
        init
      );
    }
  } as typeof Request;
});

afterEach(() => server.events.removeAllListeners());

async function systemTemplate() {
  const list = await getReportTemplates();
  const template = list.data.find((row) => row.isDefault && row.reportType === 'OBJECTS');
  if (!template) throw new Error('Missing demo system template');
  return template;
}

describe('report templates', () => {
  it('keeps another member’s template panel read-only', async () => {
    const template = {
      ...(await systemTemplate()),
      isDefault: false,
      canEdit: false,
      canChangeDelivery: false,
      owner: { name: 'Other owner', email: 'other@example.com' },
    };
    render(
      <TemplateForm
        template={template}
        timeZone="Europe/Warsaw"
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByLabelText('Name')).toBeDisabled();
    expect(screen.getByLabelText('Send')).toBeDisabled();
    expect(screen.getByLabelText('Send to')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByText(/Other owner/)).toBeInTheDocument();
  });

  it('allows editing content while keeping delivery disabled for a restricted editor', async () => {
    const template = {
      ...(await systemTemplate()),
      isDefault: false,
      canEdit: true,
      canChangeDelivery: false,
    };
    render(
      <TemplateForm
        template={template}
        timeZone="Europe/Warsaw"
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.getByLabelText('Name')).toBeEnabled();
    expect(screen.getByLabelText('Send')).toBeDisabled();
    expect(screen.getByLabelText('Send to')).toBeDisabled();
    expect(
      screen.getByText('Only the owner or someone with full vehicle access can change delivery.')
    ).toBeInTheDocument();
  });

  it('renders local schedules, resolved owners and a visible system mark', async () => {
    const template = await systemTemplate();
    const rows = [
      template,
      {
        ...template,
        id: 'owned',
        name: 'Dispatch summary',
        isDefault: false,
        owner: { name: 'Alex Dispatcher', email: 'alex@example.com' },
        schedule: 'weekly:1:06:00',
        // Half past midnight on the 8th in Warsaw, still the 7th in UTC.
        updatedAt: '2026-10-07T22:30:00.000Z',
      },
    ];
    const columns = templateColumns(i18n.t, {
      duplicate: vi.fn(),
      remove: vi.fn(),
      pending: false,
      timeZone: 'Europe/Warsaw',
    });
    render(
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.key}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>,
      { wrapper: createWrapper() }
    );
    const system = screen.getByText(template.name).closest('tr');
    expect(system).not.toBeNull();
    expect(within(system as HTMLElement).getAllByText('System')).toHaveLength(2);
    expect(screen.getByText('Alex Dispatcher')).toBeInTheDocument();
    expect(screen.getByText('Every Monday at 06:00')).toBeInTheDocument();
    expect(screen.getByText('Europe/Warsaw')).toBeInTheDocument();
    expect(screen.getByText('08/10/2026, 00:30:00')).toBeInTheDocument();
    expect(
      within(system as HTMLElement).queryByRole('button', { name: 'Delete' })
    ).not.toBeInTheDocument();
  });

  it('saves panel edits through the update endpoint and preserves local delivery time', async () => {
    const template = await duplicateReportTemplate((await systemTemplate()).id);
    const onSaved = vi.fn();
    render(
      <TemplateForm
        template={template}
        timeZone="Europe/Warsaw"
        onSaved={onSaved}
        onCancel={vi.fn()}
      />,
      { wrapper: createWrapper() }
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Monday dispatch' } });
    fireEvent.change(screen.getByLabelText('Send'), { target: { value: 'weekly' } });
    fireEvent.change(screen.getByLabelText('Local time'), { target: { value: '06:00' } });
    fireEvent.change(screen.getByLabelText('Send to'), { target: { value: 'ops@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(await getReportTemplate(template.id)).toMatchObject({
      name: 'Monday dispatch',
      isDefault: false,
      schedule: 'weekly:1:06:00',
      recipients: ['ops@example.com'],
    });
    expect(screen.getByText('Organisation time zone: Europe/Warsaw')).toBeInTheDocument();
  }, 15_000);
});
