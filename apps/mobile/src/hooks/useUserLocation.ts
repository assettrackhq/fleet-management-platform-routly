import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

/**
 * Where the reader is.
 *
 * Users of the open-source competitor ask for exactly this: seeing a vehicle
 * on a map is only half an answer when the question is "how far am I from it".
 *
 * Permission is asked for on the first tap of the locate control rather than
 * at launch, because a prompt that arrives before anyone has expressed an
 * interest is a prompt that gets refused — and a refusal is permanent until
 * someone goes into system settings. Nothing else in the app needs the
 * location, so nothing else asks.
 *
 * A refusal is remembered for the session and simply leaves the control
 * inert; there is nothing useful to say about it that the system dialog has
 * not already said.
 */
export function useUserLocation() {
  const [isGranted, setIsGranted] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const request = useCallback(async (): Promise<Location.LocationObject | null> => {
    if (isAsking) return null;
    setIsAsking(true);
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      const permission = existing.granted
        ? existing
        : await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        setIsGranted(false);
        return null;
      }

      setIsGranted(true);
      // Balanced rather than best: this is "roughly where am I relative to the
      // fleet", not turn-by-turn, and the high-accuracy fix costs seconds.
      return await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
    } catch {
      return null;
    } finally {
      setIsAsking(false);
    }
  }, [isAsking]);

  return { isGranted, isAsking, request };
}
