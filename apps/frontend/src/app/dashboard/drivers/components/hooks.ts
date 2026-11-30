import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import type { DriverResponse } from '@/lib/api/drivers';
import { type DriverFormData, driverFormSchema } from './types';

interface UseDriverFormOptions {
  driver?: DriverResponse;
  onSubmit: (data: DriverFormData) => Promise<void>;
}

export function useDriverForm({ driver, onSubmit }: UseDriverFormOptions) {
  const form = useForm<DriverFormData>({
    resolver: zodResolver(driverFormSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      licenseNumber: '',
      licenseExpiry: '',
    },
  });

  const { reset, handleSubmit } = form;

  // Reset form when driver changes
  useEffect(() => {
    if (driver) {
      reset({
        name: driver.name,
        phone: driver.phone || '',
        email: driver.email || '',
        licenseNumber: driver.licenseNumber || '',
        // Stored as UTC midnight of the day entered, so read back in UTC: the
        // reader's own calendar would show the day before west of Greenwich.
        licenseExpiry: driver.licenseExpiry
          ? new Date(driver.licenseExpiry).toISOString().slice(0, 10)
          : '',
      });
    } else {
      reset({
        name: '',
        phone: '',
        email: '',
        licenseNumber: '',
        licenseExpiry: '',
      });
    }
  }, [driver, reset]);

  const handleFormSubmit = useCallback(
    async (data: DriverFormData) => {
      await onSubmit({
        ...data,
        email: data.email || null,
        phone: data.phone || null,
        licenseNumber: data.licenseNumber || null,
        licenseExpiry: data.licenseExpiry || null,
      });
    },
    [onSubmit]
  );

  return {
    form,
    handleFormSubmit: handleSubmit(handleFormSubmit),
  };
}
