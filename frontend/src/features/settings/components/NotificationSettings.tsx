import { Link } from '@tanstack/react-router';
import { useId } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { useMe, useUpdateSettings } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { SettingsCard } from './SettingsCard';

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleRow = ({ title, description, checked, onChange }: ToggleRowProps) => {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="grid gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {title}
        </label>
        <p id={`${id}-description`} className="text-13 text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${id}-description`}
        className="mt-0.5"
      />
    </div>
  );
};

export const NotificationSettings = () => {
  const me = useMe();
  const updateSettings = useUpdateSettings();
  const change = (body: { emailDigest?: boolean; emailReminders?: boolean }, message: string) =>
    updateSettings.mutate(body, {
      onSuccess: () => toast.success(message),
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <SettingsCard title="Email" description={`Sent to ${me.email}.`}>
      <ToggleRow
        title="Weekly summary"
        description="Monday morning: what came in and went out last week, your top categories and budgets running low."
        checked={me.settings.emailDigest}
        onChange={(emailDigest) =>
          change({ emailDigest }, emailDigest ? 'Weekly summary on' : 'Weekly summary off')
        }
      />
      <ToggleRow
        title="Reminders"
        description="Bills coming due and the reminders you set yourself."
        checked={me.settings.emailReminders}
        onChange={(emailReminders) =>
          change({ emailReminders }, emailReminders ? 'Reminder emails on' : 'Reminder emails off')
        }
      />
      <p className="border-t pt-4 text-13 text-muted-foreground">
        With{' '}
        <Link to="/settings/telegram" className="text-foreground underline underline-offset-4">
          Telegram connected
        </Link>
        , reminders arrive there as well.
      </p>
    </SettingsCard>
  );
};
