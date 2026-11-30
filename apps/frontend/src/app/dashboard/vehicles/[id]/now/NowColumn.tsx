import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/ui';
import { LiveValues } from '@/components/vehicle/LiveValues';
import { useIsPhone } from '@/hooks/useMediaQuery';
import type { LiveVehicle, SensorChannel } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Accumulators } from './Accumulators';
import { NowMap } from './NowMap';

interface NowColumnProps {
  vehicleId: string;
  name: string;
  live?: LiveVehicle;
  channels: SensorChannel[];
  towed: boolean;
  /** The page's period, as the API takes it: the map draws its track. */
  range: { from: string; to: string };
}

/**
 * "Now" (spec V1): the live state, on every tab.
 *
 * From 1280px it is the sticky right column, map over values. Below that it
 * sits above the tabs as one card, map beside values, and the map can be folded
 * away. On a phone the header's status line already says the essentials, so
 * the card folds down to a "more" toggle.
 */
export function NowColumn({ vehicleId, name, live, channels, towed, range }: NowColumnProps) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const [expanded, setExpanded] = useState(false);
  const [mapOpen, setMapOpen] = useState(true);

  if (isPhone && !expanded) {
    return (
      <Button
        variant="outline"
        className="w-full justify-between"
        onClick={() => setExpanded(true)}
      >
        {t('vehiclePage.now.title')}
        <span className="flex items-center gap-1 text-muted-foreground">
          {t('vehiclePage.now.more')}
          <ChevronDown />
        </span>
      </Button>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid md:grid-cols-2 xl:grid-cols-1">
        {mapOpen ? (
          // Beside the values the map takes the row's height, so it reaches
          // the card's bottom edge however tall the values grow; stacked, it
          // keeps a height of its own.
          <div className="h-[200px] border-b border-border md:h-auto md:min-h-[240px] md:border-r md:border-b-0 xl:h-[260px] xl:min-h-0 xl:border-r-0 xl:border-b">
            <NowMap vehicleId={vehicleId} name={name} live={live} range={range} />
          </div>
        ) : null}
        <div className={cn('space-y-3 p-3', !mapOpen && 'md:col-span-2')}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t('vehiclePage.now.title')}
            </h2>
            <div className="flex gap-1 xl:hidden">
              <Button variant="ghost" size="sm" onClick={() => setMapOpen((open) => !open)}>
                {mapOpen ? t('vehiclePage.now.hideMap') : t('vehiclePage.now.showMap')}
              </Button>
              {isPhone ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setExpanded(false)}
                  aria-label={t('vehiclePage.now.less')}
                >
                  <ChevronUp />
                </Button>
              ) : null}
            </div>
          </div>
          <LiveValues live={live} channels={channels} towed={towed} />
          <div className="border-t border-border pt-3">
            <Accumulators vehicleId={vehicleId} assetClass={towed ? 'UNPOWERED' : 'POWERED'} />
          </div>
        </div>
      </div>
    </Card>
  );
}
