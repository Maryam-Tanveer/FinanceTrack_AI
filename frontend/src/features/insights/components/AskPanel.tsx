import { ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api-error';
import { cn } from '@/lib/cn';
import { useAskInsight } from '../api';
import { chatHistory, SUGGESTED_QUESTIONS, type ChatTurn } from '../lib';

/** Ask about your money: answered by Workers AI from the user's own numbers. Nothing is saved. */
export const AskPanel = () => {
  const ask = useAskInsight();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [turns.length, ask.isPending]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || ask.isPending) return;
    setFailure(null);
    const history = chatHistory(turns);
    setTurns((current) => [...current, { role: 'user', content: trimmed }]);
    setQuestion('');
    try {
      const answer = await ask.mutateAsync({ question: trimmed, history });
      setTurns((current) => [...current, { role: 'assistant', content: answer }]);
    } catch (error) {
      setFailure(errorMessage(error));
      // Let them try the same question again.
      setTurns((current) => current.slice(0, -1));
      setQuestion(trimmed);
    }
  };

  return (
    <Card className="grid gap-4 p-5">
      {turns.length === 0 ? (
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((suggestion) => (
            <Button key={suggestion} variant="outline" size="sm" onClick={() => void send(suggestion)}>
              {suggestion}
            </Button>
          ))}
        </div>
      ) : (
        <ol className="grid max-h-96 gap-3 overflow-y-auto" aria-live="polite">
          {turns.map((turn, index) => (
            <li
              key={index}
              className={cn(
                'max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-line',
                turn.role === 'user' ? 'justify-self-end bg-muted' : 'justify-self-start border',
              )}
            >
              <span className="sr-only">{turn.role === 'user' ? 'You asked: ' : 'Answer: '}</span>
              {turn.content}
            </li>
          ))}
          {ask.isPending ? (
            <li className="flex items-center gap-2 text-13 text-muted-foreground">
              <Spinner /> Looking at your numbers…
            </li>
          ) : null}
          <div ref={endRef} />
        </ol>
      )}
      {failure ? (
        <p role="alert" className="text-13 text-destructive">
          {failure}
        </p>
      ) : null}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(question);
        }}
      >
        <Textarea
          aria-label="Your question"
          rows={1}
          maxLength={500}
          value={question}
          placeholder="Ask in English or Roman Urdu"
          className="min-h-9 resize-none"
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void send(question);
            }
          }}
        />
        <Button type="submit" size="icon" aria-label="Ask" disabled={ask.isPending || !question.trim()}>
          {ask.isPending ? <Spinner /> : <ArrowUp />}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        Answers come from your own numbers and can be wrong. Questions count toward your daily AI allowance.
      </p>
    </Card>
  );
};
