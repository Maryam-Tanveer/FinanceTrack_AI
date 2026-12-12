import { Camera, Mic } from 'lucide-react';
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { usePublicConfig } from '@/features/auth/api';
import { errorMessage, isApiError } from '@/lib/api-error';
import { useParseReceipt, useParseText, useParseVoice } from '../api';
import {
  MAX_TEXT_LENGTH,
  QUICK_ADD_EXAMPLES,
  recordingFileName,
  type ParseResult,
  type QuickAddSource,
} from '../lib';
import { prepareReceiptImage } from '../receipt-image';
import { useVoiceRecorder } from '../use-voice-recorder';
import { RecordingBar } from './RecordingBar';

interface QuickAddInputProps {
  text: string;
  onTextChange: (text: string) => void;
  onResult: (result: ParseResult, source: QuickAddSource) => void;
  onUseForm: () => void;
}

/** A plain Error from this screen (e.g. an unusable photo) has a message meant for the user. */
const problemMessage = (error: unknown) =>
  error instanceof Error && !isApiError(error) && !(error instanceof TypeError)
    ? error.message
    : errorMessage(error);

export const QuickAddInput = ({ text, onTextChange, onResult, onUseForm }: QuickAddInputProps) => {
  const config = usePublicConfig();
  const parseText = useParseText();
  const parseVoice = useParseVoice();
  const parseReceipt = useParseReceipt();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const recorder = useVoiceRecorder(({ blob, mimeType }) =>
    parseVoice.mutate(
      { file: blob, fileName: recordingFileName(mimeType) },
      { onSuccess: (result) => onResult(result, 'VOICE') },
    ),
  );

  const busy = parseText.isPending || parseVoice.isPending || parseReceipt.isPending;
  const error = parseText.error ?? parseVoice.error ?? parseReceipt.error;
  const canUseMedia = config.data?.ai === true;
  const resetErrors = () => {
    parseText.reset();
    parseVoice.reset();
    parseReceipt.reset();
    setPhotoError(null);
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    resetErrors();
    parseText.mutate(value, { onSuccess: (result) => onResult(result, 'WEB') });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter reads it; Shift+Enter adds a line.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    resetErrors();
    try {
      const image = await prepareReceiptImage(file);
      parseReceipt.mutate(image, { onSuccess: (result) => onResult(result, 'RECEIPT') });
    } catch (problem) {
      setPhotoError(problemMessage(problem));
    }
  };

  const busyLabel = parseVoice.isPending
    ? 'Listening to your voice note...'
    : parseReceipt.isPending
      ? 'Reading the receipt...'
      : 'Reading...';

  return (
    <form onSubmit={submit} className="grid gap-4" aria-busy={busy}>
      <div className="grid gap-2">
        <Textarea
          aria-label="What did you spend or receive?"
          rows={3}
          maxLength={MAX_TEXT_LENGTH}
          placeholder={`e.g. ${QUICK_ADD_EXAMPLES[0]}`}
          value={text}
          disabled={busy || recorder.status === 'recording'}
          onChange={(event) => onTextChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Try</span>
          {QUICK_ADD_EXAMPLES.slice(1).map((example) => (
            <button
              key={example}
              type="button"
              className="rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
              onClick={() => onTextChange(example)}
            >
              {example}
            </button>
          ))}
        </p>
      </div>

      {error || photoError ? (
        <Alert variant="destructive">{photoError ?? problemMessage(error)}</Alert>
      ) : null}
      {recorder.status === 'denied' ? (
        <Alert>
          Microphone access is blocked. Allow it in your browser&apos;s site settings, or type instead.
        </Alert>
      ) : null}

      {recorder.status === 'recording' ? (
        <RecordingBar seconds={recorder.seconds} onCancel={recorder.cancel} onStop={recorder.stop} />
      ) : busy ? (
        <p role="status" className="flex h-9 items-center gap-2 text-13 text-muted-foreground">
          <Spinner />
          {busyLabel}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {canUseMedia && recorder.status !== 'unsupported' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetErrors();
                void recorder.start();
              }}
            >
              <Mic />
              Voice note
            </Button>
          ) : null}
          {canUseMedia ? (
            <>
              <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <Camera />
                Receipt photo
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                  void onPhoto(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </>
          ) : null}
          <Button type="submit" className="ml-auto" disabled={!text.trim()}>
            Read it
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Prefer a form?{' '}
        <Button variant="link" className="text-xs" onClick={onUseForm}>
          Fill in the details yourself
        </Button>
      </p>
    </form>
  );
};
