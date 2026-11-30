import { SearchField, type SearchFieldProps } from '@routly/ui';
import { useTranslation } from 'react-i18next';

/**
 * The shared search field with this app's words supplied.
 *
 * The markup moved to `@routly/ui` when the admin console turned out to be
 * carrying its own, older copy — one without a clear button. What stays here is
 * the translation, which the package cannot do.
 */

type SearchInputProps = Omit<SearchFieldProps, 'clearLabel'>;

export function SearchInput({ placeholder, 'aria-label': ariaLabel, ...props }: SearchInputProps) {
  const { t } = useTranslation();
  const placeholderText = placeholder ?? t('common.search');
  return (
    <SearchField
      placeholder={placeholderText}
      // A placeholder is not a name: it vanishes with the first keystroke.
      aria-label={ariaLabel ?? placeholderText}
      clearLabel={t('common.clearSearch')}
      {...props}
    />
  );
}
