import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { useUpdateSettings } from '@/features/auth/api';
import type { UserSettings } from '@/lib/api-types';
import { errorMessage } from '@/lib/api-error';
import { browserTimezone, CURRENCIES, timezoneOptions } from '../lib';

const schema = z.object({ currency: z.string().length(3), timezone: z.string().min(1) });
type Values = z.infer<typeof schema>;

interface PreferencesStepProps {
  settings: UserSettings;
  onDone: () => void;
}

export const PreferencesStep = ({ settings, onDone }: PreferencesStepProps) => {
  const updateSettings = useUpdateSettings();
  const detected = browserTimezone();
  const timezones = useMemo(
    () => timezoneOptions(settings.timezone, detected),
    [settings.timezone, detected],
  );
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currency: settings.currency, timezone: detected },
  });

  const onSubmit = async (values: Values) => {
    try {
      await updateSettings.mutateAsync(values);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5">
      <Field label="Currency" hint="Used for new accounts, totals and reports.">
        {(control) => (
          <NativeSelect {...control} {...register('currency')}>
            {CURRENCIES.map((currency) => (
              <option key={currency.value} value={currency.value}>
                {currency.label}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Timezone" hint="Decides when your day, week and month begin.">
        {(control) => (
          <NativeSelect {...control} {...register('timezone')}>
            {timezones.map((timezone) => (
              <option key={timezone} value={timezone}>
                {timezone.replaceAll('_', ' ')}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Spinner /> : null}
          Continue
        </Button>
      </div>
    </form>
  );
};
