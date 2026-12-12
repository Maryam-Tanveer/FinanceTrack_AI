import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

interface AuthShellProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Small print under the card, e.g. "No account? Sign up". */
  footer?: ReactNode;
}

/** Centered layout shared by every sign-in related screen. */
export const AuthShell = ({ title, description, children, footer }: AuthShellProps) => (
  <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center sm:py-16">
    <div className="w-full max-w-sm">
      <Link
        to="/"
        className="mb-8 inline-flex rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Logo />
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description ? <p className="mt-2 text-sm text-muted-foreground">{description}</p> : null}
      <div className="mt-8">{children}</div>
      {footer ? <div className="mt-8 text-13 text-muted-foreground">{footer}</div> : null}
    </div>
  </div>
);
