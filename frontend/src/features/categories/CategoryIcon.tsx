import { Circle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CATEGORY_ICONS } from './icons';

export const CategoryIcon = ({
  icon,
  className,
}: {
  icon: string | null | undefined;
  className?: string;
}) => {
  const Icon = (icon && CATEGORY_ICONS[icon]) || Circle;
  return <Icon aria-hidden className={cn('size-4', className)} strokeWidth={1.75} />;
};
