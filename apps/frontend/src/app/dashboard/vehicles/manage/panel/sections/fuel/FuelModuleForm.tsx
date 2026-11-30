import { FuelModuleFields } from '@/components/fuel-module/FuelModuleFields';
import { ProfileLayerForm } from '@/components/profile-inheritance/ProfileLayerForm';
import { useRole } from '@/hooks';
import { useUnitFuelModule } from './useUnitFuelModule';

/**
 * The fuel module of one unit (#114): its level sensors, fill and drain
 * criteria, filtration and consumption method. Saved as the unit's own layer
 * over its group's and the fleet's values, each field saying which of them it
 * comes from (#196); after a save a recalculation of past fills and drains is
 * offered — settings change what is detected from now on, not what was
 * detected before.
 */
export function FuelModuleForm({ vehicleId }: { vehicleId: string }) {
  const { isAdmin } = useRole();
  const fuel = useUnitFuelModule(vehicleId);

  return (
    <div className="mt-4 border-t border-border pt-2">
      <ProfileLayerForm
        layer={fuel.layer}
        target={fuel.target}
        canEdit={isAdmin}
        recalculate="fuel"
      >
        {(shown) => (
          <FuelModuleFields
            value={shown}
            inherited={fuel.layer.inherited ?? shown}
            onChange={fuel.layer.setField}
            disabled={!isAdmin || fuel.layer.inherit}
            sensors={fuel.levelSensors}
            source={{ of: fuel.layer.sourceOf, scope: 'VEHICLE' }}
          />
        )}
      </ProfileLayerForm>
    </div>
  );
}
