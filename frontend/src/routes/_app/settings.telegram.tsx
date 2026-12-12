import { createFileRoute } from '@tanstack/react-router';
import { TelegramSettings } from '@/features/settings/components/TelegramSettings';

export const Route = createFileRoute('/_app/settings/telegram')({
  head: () => ({ meta: [{ title: 'Telegram · Settings · FinTrack' }] }),
  component: TelegramSettings,
});
