import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown, Radio } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DeleteConfirmModal,
  MENU_CONTENT,
  MENU_ITEM,
  MENU_ITEM_DESTRUCTIVE,
  MENU_SEPARATOR,
} from '@/components/ui';
import { DESTRUCTIVE, useCommandsPanel } from '../components/commands/hooks';

interface CommandMenuProps {
  vehicleId: string;
  provider: string | null;
  /** A free-text command needs a field; it is typed on the Device tab. */
  onOpenDevice: () => void;
}

/**
 * The header's "Command ▾": the same commands, gating and confirmation as the
 * Device tab's panel, one click from any tab. Nothing is offered for a vehicle
 * whose gateway takes no commands.
 */
export function CommandMenu({ vehicleId, provider, onOpenDevice }: CommandMenuProps) {
  const { t } = useTranslation();
  const panel = useCommandsPanel(vehicleId, provider);

  if (panel.isLoading || !panel.isConfigured) return null;

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="outline" disabled={panel.isSending}>
            <Radio />
            {t('vehiclePage.actions.command')}
            <ChevronDown />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className={MENU_CONTENT} sideOffset={5} align="end">
            {panel.available
              .filter((type) => type !== 'CUSTOM')
              .map((type) => (
                <DropdownMenu.Item
                  key={type}
                  disabled={panel.isDisabled(type)}
                  onSelect={() => panel.run(type)}
                  className={DESTRUCTIVE.includes(type) ? MENU_ITEM_DESTRUCTIVE : MENU_ITEM}
                >
                  {t(`commands.types.${type}` as never)}
                </DropdownMenu.Item>
              ))}
            {panel.available.includes('CUSTOM') ? (
              <>
                <DropdownMenu.Separator className={MENU_SEPARATOR} />
                <DropdownMenu.Item onSelect={onOpenDevice} className={MENU_ITEM}>
                  {t('vehiclePage.actions.customCommand')}
                </DropdownMenu.Item>
              </>
            ) : null}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <DeleteConfirmModal
        isOpen={panel.confirming !== null}
        onClose={panel.cancelConfirm}
        onConfirm={panel.confirm}
        title={t('commands.confirmTitle')}
        message={t(`commands.confirm.${panel.confirming ?? 'REBOOT'}` as never)}
        confirmLabel={t('commands.send')}
        isLoading={panel.isSending}
      />
    </>
  );
}
