import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmButton } from '@/components/ConfirmButton';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useMe } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { useConnectTelegram, useDisconnectTelegram, useTelegramLink } from '../api';
import { linkedSince, telegramAccountLabel } from '../lib';
import { SettingsCard } from './SettingsCard';

const WHAT_IT_DOES = [
  'Log spending by typing it, like "chai 150" or "petrol 3000 jazzcash"',
  'Send a voice note or a photo of a receipt',
  'Get bill and personal reminders there too',
];

export const TelegramSettings = () => {
  /** The one-time link, while we wait for the user to tap Start in Telegram. */
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const { settings } = useMe();
  const link = useTelegramLink({ isWaiting: pendingUrl !== null });
  const connect = useConnectTelegram();
  const disconnect = useDisconnectTelegram();
  const isLinked = link.data?.linked ?? false;

  // Announces the link once; the waiting box disappears by itself because the linked view replaces it.
  const announcedUrl = useRef<string | null>(null);
  useEffect(() => {
    if (pendingUrl && isLinked && announcedUrl.current !== pendingUrl) {
      announcedUrl.current = pendingUrl;
      toast.success('Telegram connected');
    }
  }, [pendingUrl, isLinked]);

  const handleConnect = async () => {
    // Opened during the click, or browsers block it; it is pointed at the link once that exists.
    const tab = window.open('', '_blank');
    try {
      const { url } = await connect.mutateAsync();
      setPendingUrl(url);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      }
    } catch (error) {
      tab?.close();
      toast.error(errorMessage(error));
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnect.mutateAsync();
      setPendingUrl(null);
      toast.success('Telegram disconnected');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <SettingsCard
      title="Telegram"
      description="Use FinTrack from a Telegram chat. Optional: everything also works here on the web."
    >
      {link.isPending ? (
        <Skeleton className="h-24" />
      ) : link.isError ? (
        <ErrorState error={link.error} onRetry={() => void link.refetch()} />
      ) : !link.data.available ? (
        <p className="text-sm text-muted-foreground">
          Telegram is not set up on this server yet. Once it is, you can connect your account here.
        </p>
      ) : link.data.linked ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{telegramAccountLabel(link.data)}</p>
            {link.data.linkedAt ? (
              <p className="text-13 text-muted-foreground">
                {linkedSince(link.data.linkedAt, settings.timezone)}
              </p>
            ) : null}
          </div>
          <div className="flex gap-2">
            {link.data.botUsername ? (
              <Button variant="outline" size="sm" asChild>
                <a href={`https://t.me/${link.data.botUsername}`} target="_blank" rel="noreferrer">
                  Open chat
                  <ExternalLink />
                </a>
              </Button>
            ) : null}
            <ConfirmButton
              confirmLabel="Disconnect?"
              onConfirm={() => void handleDisconnect()}
              disabled={disconnect.isPending}
            >
              Disconnect
            </ConfirmButton>
          </div>
        </div>
      ) : (
        <>
          <ul className="grid list-disc gap-1 pl-5 text-sm text-muted-foreground">
            {WHAT_IT_DOES.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {pendingUrl ? (
            <div className="grid gap-3 rounded-md border p-4" aria-live="polite">
              <p className="flex items-center gap-2 text-sm">
                <Spinner />
                Waiting for you to tap Start in Telegram…
              </p>
              <p className="text-13 text-muted-foreground">
                Telegram did not open? Use the button below. The link works once, for 10 minutes.
              </p>
              <div className="flex gap-2">
                <Button size="sm" asChild>
                  <a href={pendingUrl} target="_blank" rel="noreferrer">
                    Open Telegram
                    <ExternalLink />
                  </a>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setPendingUrl(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              className="justify-self-start"
              onClick={() => void handleConnect()}
              disabled={connect.isPending}
            >
              {connect.isPending ? <Spinner /> : null}
              Connect Telegram
            </Button>
          )}
        </>
      )}
    </SettingsCard>
  );
};
