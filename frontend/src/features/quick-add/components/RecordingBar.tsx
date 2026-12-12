import { Button } from '@/components/ui/button';
import { formatDuration } from '../lib';
import { MAX_RECORDING_SECONDS } from '../use-voice-recorder';

interface RecordingBarProps {
  seconds: number;
  onCancel: () => void;
  onStop: () => void;
}

/** Shown while the microphone is on: elapsed time, Cancel, and Done. */
export const RecordingBar = ({ seconds, onCancel, onStop }: RecordingBarProps) => (
  <div className="flex items-center gap-3 rounded-md border px-3 py-1.5">
    <span
      className="size-2 shrink-0 animate-pulse rounded-full bg-destructive motion-reduce:animate-none"
      aria-hidden
    />
    <p role="status" className="text-13 tabular-nums">
      Recording {formatDuration(seconds)}
      <span className="text-muted-foreground"> / {formatDuration(MAX_RECORDING_SECONDS)}</span>
    </p>
    <div className="ml-auto flex gap-2">
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Cancel
      </Button>
      <Button size="sm" onClick={onStop}>
        Done
      </Button>
    </div>
  </div>
);
