import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/ui/spinner';
import { ACCENTS, CORNERS, THEME_MODES } from '@/config/appearance.config';
import { useMe, useUpdateSettings } from '@/features/auth/api';
import { browserTimezone, CURRENCIES, timezoneOptions } from '@/features/onboarding/lib';
import { formatRaastId, isRaastId, normalizeRaastId } from '@/features/persons/lib';
import type { Schemas, UserSettings } from '@/lib/api-types';
import { errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { SettingsCard } from './SettingsCard';

const moneySchema = z.object({ currency: z.string().length(3), timezone: z.string().min(1) });
type MoneyValues = z.infer<typeof moneySchema>;

const MoneyAndTime = ({ settings }: { settings: UserSettings }) => {
  const updateSettings = useUpdateSettings();
  const detected = browserTimezone();
  const timezones = useMemo(
    () => timezoneOptions(settings.timezone, detected),
    [settings.timezone, detected],
  );
  const { register, handleSubmit, formState, reset } = useForm<MoneyValues>({
    resolver: zodResolver(moneySchema),
    values: { currency: settings.currency, timezone: settings.timezone },
  });
  const onSubmit = async (values: MoneyValues) => {
    try {
      await updateSettings.mutateAsync(values);
      reset(values);
      toast.success('Preferences saved');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  return (
    <SettingsCard title="Money and time">
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Currency" hint="For new accounts and for totals. Existing accounts keep theirs.">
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
        </div>
        {formState.isDirty ? (
          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={formState.isSubmitting}>
              {formState.isSubmitting ? <Spinner /> : null}
              Save
            </Button>
          </div>
        ) : null}
      </form>
    </SettingsCard>
  );
};

const RaastIdCard = ({ saved }: { saved: string | null }) => {
  const updateSettings = useUpdateSettings();
  const [input, setInput] = useState(saved ? formatRaastId(saved) : '');
  const normalized = normalizeRaastId(input);
  const isValid = normalized === '' || isRaastId(normalized);
  const raastId = isValid && normalized ? normalized : null;
  const isChanged = raastId !== saved;

  const save = async () => {
    try {
      await updateSettings.mutateAsync({ raastId });
      toast.success(raastId ? 'Raast ID saved' : 'Raast ID removed');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <SettingsCard
      title="Getting paid back"
      description="Added to the reminder you send someone who owes you, so they can pay you directly."
    >
      <Field
        label="Your Raast ID"
        error={isValid ? undefined : 'Use your Raast mobile number (03XX XXXXXXX) or IBAN (PK…).'}
        hint="The mobile number or IBAN linked to Raast in your bank app."
      >
        {(control) => (
          <div className="flex gap-2">
            <Input
              {...control}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="0300 1234567"
              autoComplete="off"
            />
            {isChanged && isValid ? (
              <Button variant="outline" onClick={() => void save()} disabled={updateSettings.isPending}>
                {updateSettings.isPending ? <Spinner /> : null}
                {raastId ? 'Save' : 'Remove'}
              </Button>
            ) : null}
          </div>
        )}
      </Field>
    </SettingsCard>
  );
};

const Appearance = ({ settings }: { settings: UserSettings }) => {
  const updateSettings = useUpdateSettings();
  // Applied at once (optimistically); a failed save puts the previous look back.
  const change = (body: Schemas['UpdateSettingsBody']) =>
    updateSettings.mutate(body, { onError: (error) => toast.error(errorMessage(error)) });

  return (
    <SettingsCard title="Appearance" description="Saved to your account, so it follows you to every device.">
      <div className="grid gap-2">
        <p className="text-sm font-medium">Theme</p>
        <Segmented
          label="Theme"
          value={settings.themeMode}
          onValueChange={(themeMode) => change({ themeMode })}
          options={THEME_MODES}
          className="w-full sm:w-auto sm:justify-self-start"
        />
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Accent color</legend>
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((accent) => {
            const isSelected = settings.accentColor === accent.value;
            return (
              <button
                key={accent.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => change({ accentColor: accent.value })}
                className={cn(
                  'flex h-9 items-center gap-2 rounded-md border px-3 text-13 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring',
                  isSelected && 'border-foreground/40 bg-accent font-medium',
                )}
              >
                <span
                  data-accent={accent.value}
                  aria-hidden
                  className="accent-swatch flex size-4 items-center justify-center rounded-full"
                >
                  {isSelected ? <Check className="size-3 text-background" strokeWidth={3} /> : null}
                </span>
                {accent.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-2">
        <p className="text-sm font-medium">Corners</p>
        <Segmented
          label="Corners"
          value={settings.cornerStyle}
          onValueChange={(cornerStyle) => change({ cornerStyle })}
          options={CORNERS}
          className="w-full sm:w-auto sm:justify-self-start"
        />
      </div>
    </SettingsCard>
  );
};

export const PreferencesSettings = () => {
  const { settings } = useMe();
  return (
    <>
      <MoneyAndTime settings={settings} />
      <Appearance settings={settings} />
      <RaastIdCard saved={settings.raastId} />
    </>
  );
};
