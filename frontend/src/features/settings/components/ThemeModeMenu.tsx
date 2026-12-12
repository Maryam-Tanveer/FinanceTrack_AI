import { Monitor, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { THEME_MODES, type ThemeMode } from '@/config/appearance.config';
import { useUpdateSettings } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';

const ICONS = { LIGHT: Sun, DARK: Moon, SYSTEM: Monitor } as const;

/** Light / Dark / System inside the user menu. Saved to the account, applied instantly. */
export const ThemeModeMenu = ({ mode }: { mode: ThemeMode }) => {
  const updateSettings = useUpdateSettings();
  const Icon = ICONS[mode];
  const handleChange = (value: string) => {
    const themeMode = THEME_MODES.find((option) => option.value === value)?.value;
    if (themeMode) {
      updateSettings.mutate({ themeMode }, { onError: (error) => toast.error(errorMessage(error)) });
    }
  };
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Icon />
        Theme
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuRadioGroup value={mode} onValueChange={handleChange}>
          {THEME_MODES.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
};
