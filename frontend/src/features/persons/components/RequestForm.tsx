import { Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useUpdateSettings } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { isRaastId, normalizeRaastId, requestMessage, whatsappLink, type Person } from '../lib';

interface RequestFormProps {
  person: Person;
  /** What they owe, in minor units (positive). */
  amount: number;
  currency: string;
  savedRaastId: string | null;
}

/** A ready-to-send reminder for someone who owes the user, with the user's Raast ID if they set one. */
export const RequestForm = ({ person, amount, currency, savedRaastId }: RequestFormProps) => {
  const updateSettings = useUpdateSettings();
  const [raastInput, setRaastInput] = useState(savedRaastId ?? '');
  const normalized = normalizeRaastId(raastInput);
  const isValid = normalized === '' || isRaastId(normalized);
  const raastId = isValid && normalized ? normalized : null;
  const isChanged = (raastId ?? null) !== savedRaastId;
  const message = requestMessage({ name: person.name, amount, currency, raastId });

  const saveRaastId = () =>
    updateSettings.mutate(
      { raastId },
      {
        onSuccess: () => toast.success(raastId ? 'Raast ID saved' : 'Raast ID removed'),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success('Message copied');
    } catch {
      toast.error('Could not copy. Select the text and copy it yourself.');
    }
  };

  return (
    <div className="grid gap-4">
      <Field
        label="Your Raast ID"
        error={isValid ? undefined : 'Use your Raast mobile number (03XX XXXXXXX) or IBAN (PK…).'}
        hint="Optional. The mobile number or IBAN people can send money to. Saved for next time."
      >
        {(control) => (
          <div className="flex gap-2">
            <Input
              {...control}
              value={raastInput}
              onChange={(event) => setRaastInput(event.target.value)}
              placeholder="0300 1234567"
              autoComplete="off"
            />
            {isChanged && isValid ? (
              <Button variant="outline" onClick={saveRaastId} disabled={updateSettings.isPending}>
                {updateSettings.isPending ? <Spinner /> : null}
                {raastId ? 'Save' : 'Remove'}
              </Button>
            ) : null}
          </div>
        )}
      </Field>
      <div className="grid gap-1.5">
        <p className="text-13 font-medium">Message</p>
        <p className="rounded-md border bg-muted/40 p-3 text-sm whitespace-pre-wrap" aria-live="polite">
          {message}
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => void copy()}>
          <Copy />
          Copy
        </Button>
        <Button asChild>
          <a href={whatsappLink(message, person.phone)} target="_blank" rel="noreferrer">
            <MessageCircle />
            Send on WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
};
