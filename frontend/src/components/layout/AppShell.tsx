import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';
import { UserMenu } from './UserMenu';

/** Signed-in layout: top bar and the page content. */
export const AppShell = ({ children }: { children: ReactNode }) => (
  <div className="min-h-dvh">
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4 md:px-6">
        <Link
          to="/dashboard"
          className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <Logo />
        </Link>
        <UserMenu />
      </div>
    </header>
    <main className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-6 md:py-8">{children}</main>
  </div>
);
