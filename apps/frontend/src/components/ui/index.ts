/**
 * What a screen imports from `@/components/ui`.
 *
 * The primitives live in `@routly/ui` so the admin console renders the same
 * button as the product does; this barrel keeps the import path every screen
 * already uses. Components that need translation or this app's toaster stay
 * here, because a shared package cannot depend on either.
 */
export {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardHeader,
  CardTitle,
  Checkbox,
  CheckboxMark,
  EmptyState,
  Input,
  Label,
  LoadingState,
  Logo,
  LogoMark,
  MENU_CONTENT,
  MENU_ITEM,
  MENU_ITEM_DESTRUCTIVE,
  MENU_SEPARATOR,
  ModalFooter,
  ModalShell,
  PageBody,
  PageShell,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SELECT_CONTROL,
  SegmentedControl,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TEXTAREA_CONTROL,
} from '@routly/ui';
export { ChartCard } from './ChartCard';
export { ChartSkeleton } from './ChartSkeleton';
export { DateField, DateRangeField } from './DateField';
export { DeleteConfirmModal } from './DeleteConfirmModal';
export {
  EntityCard,
  StatStrip,
  type StatTileProps,
  type StripFigure,
} from './entity-card';
export { PageHeader } from './PageHeader';
export { SearchInput } from './SearchInput';
export { SecretReveal } from './SecretReveal';
export { Spinner } from './Spinner';
