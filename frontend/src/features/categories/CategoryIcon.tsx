import {
  Briefcase,
  Car,
  Circle,
  CirclePlus,
  Clapperboard,
  Fuel,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  House,
  Laptop,
  Plane,
  Receipt,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Store,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';

/** The icons the default categories use (backend DEFAULT_CATEGORIES). Unknown names get a circle. */
const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  car: Car,
  circle: Circle,
  'circle-plus': CirclePlus,
  clapperboard: Clapperboard,
  fuel: Fuel,
  gift: Gift,
  'graduation-cap': GraduationCap,
  'hand-heart': HandHeart,
  'heart-pulse': HeartPulse,
  house: House,
  laptop: Laptop,
  plane: Plane,
  receipt: Receipt,
  'rotate-ccw': RotateCcw,
  'shopping-bag': ShoppingBag,
  'shopping-cart': ShoppingCart,
  smartphone: Smartphone,
  store: Store,
  utensils: Utensils,
};

export const CategoryIcon = ({
  icon,
  className,
}: {
  icon: string | null | undefined;
  className?: string;
}) => {
  const Icon = (icon && ICONS[icon]) || Circle;
  return <Icon aria-hidden className={cn('size-4', className)} strokeWidth={1.75} />;
};
