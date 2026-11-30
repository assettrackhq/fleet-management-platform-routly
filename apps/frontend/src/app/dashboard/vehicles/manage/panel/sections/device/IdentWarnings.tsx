import { useTranslation } from 'react-i18next';
import type { DeviceSaved } from '@/lib/api/devices';

interface IdentWarningsProps {
  warnings: DeviceSaved['warnings'];
}

export function IdentWarnings({ warnings }: IdentWarningsProps) {
  const { t } = useTranslation();
  if (!warnings.length) return null;
  return (
    <div role="status" aria-live="polite" className="mt-3 space-y-2">
      {warnings.map((warning) => (
        <p
          key={warning.code}
          className={`rounded-md p-3 text-sm ${warning.code === 'IDENT_FORMAT' || warning.code === 'IDENT_SILENT' ? 'bg-warning/12 text-warning' : 'bg-info/12 text-info'}`}
        >
          {t(`unitProps.device.warnings.${warning.code}`, {
            lastSeenAt: 'lastSeenAt' in warning ? warning.lastSeenAt : '',
          })}
        </p>
      ))}
    </div>
  );
}
