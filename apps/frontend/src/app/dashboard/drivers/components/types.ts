import { z } from 'zod';
import type { DriverResponse } from '@/lib/api/drivers';
import { emptyToNull, nameField, nullableString } from '@/lib/validation';

export const driverFormSchema = z.object({
  name: nameField(),
  phone: nullableString(20),
  email: z.string().email('validation.invalidEmail').optional().nullable().or(emptyToNull),
  licenseNumber: nullableString(50),
  licenseExpiry: nullableString(),
});

export type DriverFormData = z.infer<typeof driverFormSchema>;

export interface DriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  driver?: DriverResponse;
  onSubmit: (data: DriverFormData) => Promise<void>;
  isLoading: boolean;
}
