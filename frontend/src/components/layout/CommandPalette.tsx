import { useNavigate } from '@tanstack/react-router';
import { ListPlus, LogOut, Monitor, Moon, Plus, Sun, Upload } from 'lucide-react';
import { useEffect } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { NAV_ITEMS } from '@/config/nav.config';
import type { ThemeMode } from '@/config/appearance.config';
import { useSignOut, useUpdateSettings } from '@/features/auth/api';
import { useQuickAdd } from '@/features/quick-add/quick-add-context';
import { useTransactionDialog } from '@/features/transactions/transaction-dialog-context';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const THEME_COMMANDS: readonly { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'LIGHT', label: 'Light theme', icon: Sun },
  { mode: 'DARK', label: 'Dark theme', icon: Moon },
  { mode: 'SYSTEM', label: 'System theme', icon: Monitor },
];

/** ⌘K / Ctrl+K: jump to a screen or run an action from the keyboard. */
export const CommandPalette = ({ open, onOpenChange }: CommandPaletteProps) => {
  const navigate = useNavigate();
  const transactionDialog = useTransactionDialog();
  const quickAdd = useQuickAdd();
  const updateSettings = useUpdateSettings();
  const signOut = useSignOut();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const run = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        aria-describedby={undefined}
        className="max-w-lg gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">Search and commands</DialogTitle>
        <Command loop>
          <CommandInput placeholder="Type a command or search..." />
          <CommandList>
            <CommandEmpty>Nothing matches.</CommandEmpty>
            <CommandGroup heading="Actions">
              <CommandItem onSelect={run(quickAdd.open)} keywords={['add', 'voice', 'receipt', 'photo']}>
                <Plus />
                Quick add
              </CommandItem>
              <CommandItem onSelect={run(() => transactionDialog.open())} keywords={['form', 'manual']}>
                <ListPlus />
                Add with the form
              </CommandItem>
              <CommandItem
                onSelect={run(() => navigate({ to: '/import' }))}
                keywords={['csv', 'bank', 'statement', 'upload']}
              >
                <Upload />
                Import a CSV statement
              </CommandItem>
            </CommandGroup>
            <CommandGroup heading="Go to">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <CommandItem key={to} onSelect={run(() => navigate({ to }))}>
                  <Icon />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Appearance">
              {THEME_COMMANDS.map(({ mode, label, icon: Icon }) => (
                <CommandItem key={mode} onSelect={run(() => updateSettings.mutate({ themeMode: mode }))}>
                  <Icon />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Account">
              <CommandItem
                onSelect={run(() =>
                  signOut.mutate(undefined, { onSettled: () => navigate({ to: '/sign-in' }) }),
                )}
              >
                <LogOut />
                Sign out
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
};
