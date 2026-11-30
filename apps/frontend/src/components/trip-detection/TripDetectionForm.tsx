import { ProfileLayerForm } from '@/components/profile-inheritance/ProfileLayerForm';
import { useProfileLayer } from '@/components/profile-inheritance/useProfileLayer';
import type { ProfileTarget, TripProfile } from '@/lib/api';
import { TripDetectionFields } from './TripDetectionFields';
import type { TripSensorOptions } from './TripSensorSelects';

interface TripDetectionFormProps {
  target: ProfileTarget;
  canEdit: boolean;
  unpowered?: boolean;
  sensors?: TripSensorOptions;
}

/**
 * Trip detection at one rung (#115): the organisation's values in settings, a
 * group's in its properties, a unit's in its own. Beside each field the value
 * in effect says where it comes from; a unit's save offers to recalculate its
 * past trips — settings change what is detected from now on, not what was
 * detected before.
 */
export function TripDetectionForm({ target, canEdit, unpowered, sensors }: TripDetectionFormProps) {
  const layer = useProfileLayer<TripProfile>('trip', target);
  return (
    <ProfileLayerForm layer={layer} target={target} canEdit={canEdit} recalculate="trip">
      {(shown) => (
        <TripDetectionFields
          value={shown}
          onChange={layer.setField}
          disabled={!canEdit || layer.inherit}
          sourceOf={layer.sourceOf}
          scope={target.scope}
          unpowered={unpowered}
          sensors={sensors}
        />
      )}
    </ProfileLayerForm>
  );
}
