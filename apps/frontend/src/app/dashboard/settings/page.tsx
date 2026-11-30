import { Tabs, TabsContent, TabsList, TabsTrigger } from '@routly/ui';
import { useSearch } from '@tanstack/react-router';
import {
  Bell,
  FileText,
  Fuel,
  Gauge,
  LayoutGrid,
  Palette,
  Route,
  SlidersHorizontal,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageBody, PageHeader } from '@/components/ui';
import { useRole } from '@/hooks/useRole';
import { AppearanceSettings } from './components/AppearanceSettings';
import {
  AlertSettings,
  FuelModuleSettings,
  ScoringSettings,
  TripDetectionSettings,
} from './components/analysis';
import { BrandingSettings } from './components/BrandingSettings';
import { CustomFieldsSettings } from './components/customFields';
import { FuelSettings } from './components/FuelSettings';
import { ModuleSettings } from './components/ModuleSettings';
import { NotificationSettings } from './components/NotificationSettings';
import { StatusSettings } from './components/StatusSettings';

/** A trigger in the strip below lg, a row of the side list from lg. */
const SECTION_TAB = 'lg:justify-start lg:rounded-lg lg:py-2';

export default function SettingsPage() {
  const { t } = useTranslation();
  // Reading is open to anyone who can see the fleet: an operator looking at odd
  // trips should be able to find out which thresholds produced them. Writing is
  // not, because these numbers decide what every report in the organisation means.
  const { isAdmin: canEdit } = useRole();
  const { tab } = useSearch({ from: '/_authenticated/dashboard/settings' });

  return (
    <PageBody narrow className="lg:max-w-5xl">
      <PageHeader
        title={t('analysisSettings.page.title')}
        description={t('analysisSettings.page.description')}
      />

      {/* Nine sections do not fit one strip in a page this wide, and a strip that
          scrolls hides the last three. From lg they stand as a list beside the
          content, the way most settings screens hold them. */}
      <Tabs
        defaultValue={tab || 'appearance'}
        className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-8"
      >
        <TabsList className="flex justify-start lg:sticky lg:top-6 lg:flex-col lg:items-stretch lg:rounded-xl lg:p-1">
          <TabsTrigger
            value="appearance"
            className={SECTION_TAB}
            icon={<Palette className="w-4 h-4" />}
          >
            {t('analysisSettings.page.appearance')}
          </TabsTrigger>
          <TabsTrigger
            value="notifications"
            className={SECTION_TAB}
            icon={<Bell className="w-4 h-4" />}
          >
            {t('analysisSettings.page.notifications')}
          </TabsTrigger>
          <TabsTrigger value="alerts" className={SECTION_TAB} icon={<Bell className="w-4 h-4" />}>
            {t('analysisSettings.tabs.alerts')}
          </TabsTrigger>
          <TabsTrigger value="trips" className={SECTION_TAB} icon={<Route className="w-4 h-4" />}>
            {t('analysisSettings.tabs.trips')}
          </TabsTrigger>
          <TabsTrigger
            value="scoring"
            className={SECTION_TAB}
            icon={<SlidersHorizontal className="w-4 h-4" />}
          >
            {t('analysisSettings.tabs.scoring')}
          </TabsTrigger>
          <TabsTrigger value="status" className={SECTION_TAB} icon={<Gauge className="w-4 h-4" />}>
            {t('analysisSettings.page.statusThresholds')}
          </TabsTrigger>
          <TabsTrigger value="fuel" className={SECTION_TAB} icon={<Fuel className="w-4 h-4" />}>
            {t('analysisSettings.page.fuelMonitoring')}
          </TabsTrigger>
          <TabsTrigger
            value="modules"
            className={SECTION_TAB}
            icon={<LayoutGrid className="w-4 h-4" />}
          >
            {t('settings.modules.tab')}
          </TabsTrigger>
          <TabsTrigger
            value="branding"
            className={SECTION_TAB}
            icon={<FileText className="w-4 h-4" />}
          >
            {t('analysisSettings.page.reportBranding')}
          </TabsTrigger>
          <TabsTrigger
            value="custom-fields"
            className={SECTION_TAB}
            icon={<LayoutGrid className="w-4 h-4" />}
          >
            {t('customFields.title')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="custom-fields" className="lg:mt-0">
          <CustomFieldsSettings />
        </TabsContent>
        <TabsContent value="appearance" className="lg:mt-0">
          <AppearanceSettings />
        </TabsContent>

        <TabsContent value="notifications" className="lg:mt-0">
          <NotificationSettings />
        </TabsContent>

        <TabsContent value="alerts" className="lg:mt-0">
          <AlertSettings canEdit={canEdit} />
        </TabsContent>

        <TabsContent value="trips" className="lg:mt-0">
          <TripDetectionSettings canEdit={canEdit} />
        </TabsContent>

        <TabsContent value="scoring" className="lg:mt-0">
          <ScoringSettings canEdit={canEdit} />
        </TabsContent>

        <TabsContent value="status" className="lg:mt-0">
          <StatusSettings />
        </TabsContent>

        <TabsContent value="modules" className="lg:mt-0">
          <ModuleSettings />
        </TabsContent>

        <TabsContent value="fuel" className="space-y-6 lg:mt-0">
          <FuelSettings />
          <FuelModuleSettings canEdit={canEdit} />
        </TabsContent>

        <TabsContent value="branding" className="lg:mt-0">
          <BrandingSettings />
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}
