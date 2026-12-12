import { useState } from 'react';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';
import type { ParseResult, QuickAddSource } from '../lib';
import { DraftReview } from './DraftReview';
import { QuickAddInput } from './QuickAddInput';

type Step = { name: 'input' } | { name: 'review'; result: ParseResult; source: QuickAddSource };

interface QuickAddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Type, say or snap a transaction; check what was understood; save. */
export const QuickAddDialog = ({ open, onOpenChange }: QuickAddDialogProps) => {
  const [step, setStep] = useState<Step>({ name: 'input' });
  const [text, setText] = useState('');
  const transactionDialog = useTransactionDialog();
  const close = () => onOpenChange(false);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={step.name === 'input' ? 'Quick add' : 'Check and save'}
      description={
        step.name === 'input'
          ? 'Type it the way you would say it, in English or Roman Urdu. Nothing is saved until you confirm.'
          : undefined
      }
      className={step.name === 'review' ? 'max-h-[80vh] max-w-xl overflow-y-auto' : undefined}
    >
      {step.name === 'input' ? (
        <QuickAddInput
          text={text}
          onTextChange={setText}
          onResult={(result, source) => setStep({ name: 'review', result, source })}
          onUseForm={() => {
            close();
            transactionDialog.open();
          }}
        />
      ) : (
        <DraftReview
          result={step.result}
          source={step.source}
          onBack={() => setStep({ name: 'input' })}
          onDone={close}
        />
      )}
    </ResponsiveDialog>
  );
};
