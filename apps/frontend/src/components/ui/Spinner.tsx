import { Spinner as BaseSpinner } from '@routly/ui';
import { useTranslation } from 'react-i18next';

/**
 * The shared spinner with this app's translation supplied.
 *
 * The ring itself lives in `@routly/ui` so the console shows the same one; the
 * package cannot reach i18n, so the default label is filled in here.
 */
interface SpinnerProps extends Omit<React.ComponentProps<typeof BaseSpinner>, 'label'> {
  label?: string;
}

export function Spinner({ label, ...props }: SpinnerProps) {
  const { t } = useTranslation();
  return <BaseSpinner label={label ?? t('common.loading')} {...props} />;
}
