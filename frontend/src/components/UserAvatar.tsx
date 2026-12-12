import { cn } from '@/lib/cn';
import { initials } from '@/lib/text';

interface UserAvatarProps {
  name: string;
  image?: string | null;
  className?: string;
}

export const UserAvatar = ({ name, image, className }: UserAvatarProps) =>
  image ? (
    <img
      src={image}
      alt=""
      referrerPolicy="no-referrer"
      className={cn('size-8 rounded-full object-cover', className)}
    />
  ) : (
    <span
      aria-hidden
      className={cn(
        'flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
