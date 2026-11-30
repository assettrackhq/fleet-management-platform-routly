/**
 * The components every Routly surface is built from.
 *
 * They live in one package rather than as a second set inside the admin console,
 * because two sets drift: the console's button would be a
 * different height, take a different focus ring and hover a different colour.
 * A person moving between the two would see two products.
 *
 * Everything here is presentational and knows nothing about routing, data
 * fetching or translation, which is what lets both applications use it. That
 * goes for the page frame as well — the shell, the title block, the rail's
 * row — because a shared button inside two different frames still reads as two
 * applications.
 * Anything that needs those — a confirm dialog with translated copy, a toaster
 * bound to one app's provider — stays with the app.
 */

export { ago } from './ago';
export {
  EMAIL_SHAPE,
  type EmailError,
  MIN_PASSWORD_LENGTH,
  type PasswordError,
  validateEmail,
  validatePassword,
} from './authForm';
export { Badge, badgeVariants } from './Badge';
export { Button, type ButtonProps, buttonVariants } from './Button';
export { Calendar, type CalendarProps } from './Calendar';
export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './Card';
export { Checkbox, CheckboxMark, type CheckboxProps } from './Checkbox';
export { ConfirmModal } from './ConfirmModal';
export { cn } from './cn';
export {
  DatePicker,
  type DatePickerProps,
  ISO_DATE,
  outOfBounds,
  parseIsoDate,
} from './DatePicker';
export {
  buildRangePresets,
  DateRangePicker,
  type DateRangePickerProps,
  type DateRangePreset,
  type DateRangeValue,
} from './DateRangePicker';
export { EmptyState } from './EmptyState';
export { ErrorState, type ErrorStateProps } from './ErrorState';
export { FieldRow, type FieldRowProps, FieldSection, type FieldSectionProps } from './FieldSection';
export { CONTROL, FIELD, FIELD_INVALID, SELECT_CONTROL, TEXTAREA_CONTROL } from './formField';
export { Input } from './Input';
export { Label } from './Label';
export { LoadingState } from './LoadingState';
export { Logo, LogoMark } from './Logo';
export { ModalFooter } from './ModalFooter';
export { ModalShell, type ModalShellProps } from './ModalShell';
export { MENU_CONTENT, MENU_ITEM, MENU_ITEM_DESTRUCTIVE, MENU_SEPARATOR } from './menu';
export { NAV_GLYPH, NAV_ROW, navLabel, navRowLayout, navRowState } from './navRow';
export { centreInStrip, useOverflowEdges } from './overflowEdges';
export { PageHeader, type PageHeaderProps } from './PageHeader';
export { PageBody, PageShell } from './PageShell';
export { Pagination, type PaginationProps, pageRange } from './Pagination';
export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from './Popover';
export {
  RecordHeader,
  type RecordHeaderLink,
  type RecordHeaderProps,
} from './RecordHeader';
export { SearchField, type SearchFieldProps } from './SearchField';
export { SegmentedControl, type SegmentedOption } from './SegmentedControl';
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './Select';
export { Separator } from './Separator';
export { SidePanel, type SidePanelProps } from './SidePanel';
export { Skeleton } from './Skeleton';
export { Spinner } from './Spinner';
export { Switch } from './Switch';
export {
  type SegmentedSize,
  segmentedItem,
  segmentedTrack,
} from './segmented';
export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from './Table';
export { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs';
export { Toaster } from './Toaster';
export {
  applyThemeClass,
  type ResolvedTheme,
  readStoredTheme,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from './themeMode';
