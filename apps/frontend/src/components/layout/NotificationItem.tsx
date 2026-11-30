import {
  AlertCircle,
  AlertTriangle,
  Car,
  Clock,
  FileWarning,
  Gauge,
  MapPin,
  Route,
  Wrench,
} from 'lucide-react';
import type { NotificationResponse, NotificationSeverity } from '@/lib/api';
import { formatTimeAgo, parseDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';

interface NotificationItemProps {
  notification: NotificationResponse;
  onMarkRead: (id: string) => void;
  onClick?: () => void;
}

const NOTIFICATION_ICONS: Record<string, React.ElementType> = {
  SPEEDING: Gauge,
  SPEEDING_END: Gauge,
  HARSH_BRAKING: AlertTriangle,
  HARSH_ACCELERATION: AlertTriangle,
  HARSH_CORNERING: AlertTriangle,
  IDLE_START: Clock,
  IDLE_END: Clock,
  GEOFENCE_ENTER: MapPin,
  GEOFENCE_EXIT: MapPin,
  TRIP_START: Route,
  TRIP_END: Route,
  MAINTENANCE_DUE: Wrench,
  MAINTENANCE_OVERDUE: Wrench,
  DOCUMENT_EXPIRING: FileWarning,
  DOCUMENT_EXPIRED: FileWarning,
};

const SEVERITY_COLORS: Record<NotificationSeverity, string> = {
  INFO: 'text-info bg-info/12',
  WARNING: 'text-warning bg-warning/12',
  CRITICAL: 'text-error bg-error/12',
};

export function NotificationItem({ notification, onMarkRead, onClick }: NotificationItemProps) {
  const Icon = NOTIFICATION_ICONS[notification.type] || AlertCircle;
  const severityClass = SEVERITY_COLORS[notification.severity];

  const handleClick = () => {
    if (!notification.isRead) {
      onMarkRead(notification.id);
    }
    onClick?.();
  };

  const created = parseDate(notification.createdAt);
  const timeAgo = created ? formatTimeAgo(created) : null;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'w-full text-left px-3 py-3 flex gap-3 hover:bg-secondary/50 transition-colors',
        !notification.isRead && 'bg-accent/5'
      )}
    >
      <div
        className={cn(
          'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
          severityClass
        )}
      >
        <Icon className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p
            className={cn(
              'text-sm font-medium',
              !notification.isRead ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {notification.title}
          </p>
          {!notification.isRead && (
            <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />
          )}
        </div>
        <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">{notification.message}</p>
        {notification.vehicle && (
          <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
            <Car className="w-3 h-3" />
            <span>
              {notification.vehicle.name} ({notification.vehicle.plateNumber})
            </span>
          </div>
        )}
        <p className="text-xs text-muted-foreground mt-1">{timeAgo}</p>
      </div>
    </button>
  );
}
