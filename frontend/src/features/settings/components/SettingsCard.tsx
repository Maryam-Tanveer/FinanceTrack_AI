import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';

interface SettingsCardProps {
  title: string;
  description?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** One group of settings with a heading. */
export const SettingsCard = ({ title, description, className, children }: SettingsCardProps) => (
  <Card className={className}>
    <CardHeader>
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <CardDescription>{description}</CardDescription> : null}
    </CardHeader>
    <CardContent className="grid gap-5">{children}</CardContent>
  </Card>
);
