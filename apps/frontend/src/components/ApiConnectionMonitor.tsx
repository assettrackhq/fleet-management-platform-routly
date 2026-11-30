import { AlertCircle, CheckCircle, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useApiHealth } from '@/hooks';
import { formatNumber } from '@/lib/locale';

const RECONNECTED_VISIBLE_MS = 3000;

interface ApiConnectionMonitorProps {
  /** Show detailed info (latency, version) */
  showDetails?: boolean;
  /** Position on screen */
  position?: 'top-right' | 'bottom-right' | 'bottom-left';
  /** Compact mode - only show when disconnected */
  compactMode?: boolean;
}

export function ApiConnectionMonitor({
  showDetails = false,
  position = 'bottom-right',
  compactMode = true,
}: ApiConnectionMonitorProps) {
  const { t } = useTranslation();
  const {
    data: health,
    isLoading,
    refetch,
  } = useApiHealth({
    refetchInterval: 30000, // Check every 30 seconds
  });

  const [isVisible, setIsVisible] = useState(!compactMode);
  // Whether the last check we acted on was a failure. A ref, not state: the
  // effect below sets and reads it, so as state, clearing it would change a
  // dependency, re-run the effect and cancel the very timer it had just
  // started, and the "reconnected" banner would never go away.
  const wasInError = useRef(false);

  useEffect(() => {
    if (health?.status === 'error') {
      wasInError.current = true;
      setIsVisible(true);
      return;
    }
    // In compact mode, show "reconnected" briefly after a failure, then hide.
    if (health?.status !== 'connected' || !wasInError.current || !compactMode) return;
    const timer = setTimeout(() => {
      wasInError.current = false;
      setIsVisible(false);
    }, RECONNECTED_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [health?.status, compactMode]);

  // Don't render in compact mode when connected
  if (compactMode && !isVisible && health?.status === 'connected') {
    return null;
  }

  const positionClasses = {
    'top-right': 'top-4 right-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
  };

  const getStatusColor = () => {
    if (isLoading) return 'bg-warning/12 border-warning/25 text-warning';
    if (health?.status === 'connected') return 'bg-success/12 border-success/25 text-success';
    return 'bg-error/12 border-error/25 text-error';
  };

  const getStatusIcon = () => {
    if (isLoading) return <RefreshCw className="w-4 h-4 animate-spin" />;
    if (health?.status === 'connected') return <CheckCircle className="w-4 h-4" />;
    return <AlertCircle className="w-4 h-4" />;
  };

  const formatLatency = (ms?: number) => {
    if (!ms) return '-';
    if (ms < 100)
      return t('format.latency.ms', { value: ms, quality: t('format.latency.excellent') });
    if (ms < 300) return t('format.latency.ms', { value: ms, quality: t('format.latency.good') });
    if (ms < 1000) return t('format.latency.ms', { value: ms, quality: t('format.latency.slow') });
    return t('format.latency.seconds', {
      value: formatNumber(ms / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      quality: t('format.latency.verySlow'),
    });
  };

  return (
    <div className={`fixed ${positionClasses[position]} z-50 transition-all duration-300`}>
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-md border backdrop-blur-xs ${getStatusColor()}`}
      >
        {getStatusIcon()}

        <div className="flex flex-col">
          <span className="text-xs font-medium">
            {isLoading && t('fleet.apiChecking')}
            {!isLoading && health?.status === 'connected' && t('fleet.apiConnected')}
            {!isLoading && health?.status === 'error' && t('fleet.apiDisconnected')}
          </span>

          {showDetails && health?.status === 'connected' && (
            <span className="text-2xs opacity-70">
              {formatLatency(health.latency)}
              {health.version && ` • v${health.version}`}
            </span>
          )}

          {health?.status === 'error' && health.error && (
            <span className="text-2xs opacity-70 max-w-[200px] truncate">{health.error}</span>
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="ml-2"
          onClick={() => refetch()}
          aria-label={t('common.checkConnection')}
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>

        {compactMode && (
          <Button
            variant="ghost"
            size="icon"
            className="ml-1"
            onClick={() => setIsVisible(false)}
            aria-label={t('common.dismiss')}
          >
            ×
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Simple inline connection indicator for header/navbar
 */
export function ConnectionIndicator() {
  const { t } = useTranslation();
  const { data: health, isLoading } = useApiHealth({
    refetchInterval: 60000, // Less frequent for inline indicator
  });

  if (isLoading) {
    return (
      <div
        className="flex items-center gap-1.5 text-warning"
        title={t('common.checkingConnection')}
      >
        <RefreshCw className="w-3 h-3 animate-spin" />
      </div>
    );
  }

  if (health?.status === 'connected') {
    return (
      <div
        className="flex items-center gap-1.5 text-success"
        title={t('fleet.connectedLatency', { ms: health.latency })}
      >
        <Wifi className="w-3.5 h-3.5" />
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 text-error"
      title={health?.error || t('fleet.disconnected')}
    >
      <WifiOff className="w-3.5 h-3.5" />
    </div>
  );
}
