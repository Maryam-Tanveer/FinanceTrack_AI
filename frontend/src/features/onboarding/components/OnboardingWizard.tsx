import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Logo } from '@/components/Logo';
import { useMe, useUpdateSettings } from '@/features/auth/api';
import { AccountsStep } from './AccountsStep';
import { GoalStep } from './GoalStep';
import { PreferencesStep } from './PreferencesStep';
import { StepProgress } from './StepProgress';

const STEPS = [
  {
    label: 'Preferences',
    title: 'Set up FinTrack',
    description: 'A few basics so amounts and dates look right.',
  },
  {
    label: 'Accounts',
    title: 'Where do you keep money?',
    description: 'Pick your accounts and enter what each holds today. You can add more later.',
  },
  {
    label: 'Goal',
    title: 'Saving for something?',
    description: 'Optional. Set a goal now, or skip and add one any time.',
  },
] as const;

export const OnboardingWizard = ({ redirectTo }: { redirectTo: string }) => {
  const me = useMe();
  const navigate = useNavigate();
  const updateSettings = useUpdateSettings();
  const [step, setStep] = useState(0);
  const current = STEPS[step] ?? STEPS[0];
  const currency = me.settings.currency;

  const finish = async () => {
    await updateSettings.mutateAsync({ onboardingCompleted: true });
    await navigate({ to: redirectTo });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 py-10 sm:py-16">
      <Logo className="mb-10" />
      <StepProgress steps={STEPS.map((item) => item.label)} current={step} />
      <h1 className="mt-10 text-2xl font-semibold tracking-tight">{current.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{current.description}</p>
      <div className="mt-8">
        {step === 0 ? <PreferencesStep settings={me.settings} onDone={() => setStep(1)} /> : null}
        {step === 1 ? (
          <AccountsStep currency={currency} onBack={() => setStep(0)} onDone={() => setStep(2)} />
        ) : null}
        {step === 2 ? <GoalStep currency={currency} onBack={() => setStep(1)} onFinish={finish} /> : null}
      </div>
    </div>
  );
};
