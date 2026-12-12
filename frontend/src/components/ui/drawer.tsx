import type { ComponentProps } from 'react';
import { Drawer as Primitive } from 'vaul';
import { cn } from '@/lib/cn';

/** Bottom sheet for phones. On larger screens the same content goes in a Dialog. */
export const Drawer = (props: ComponentProps<typeof Primitive.Root>) => <Primitive.Root {...props} />;

export const DrawerContent = ({
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Content>) => (
  <Primitive.Portal>
    <Primitive.Overlay className="fixed inset-0 z-50 bg-foreground/20 dark:bg-background/70" />
    <Primitive.Content
      data-slot="drawer-content"
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-xl border-t bg-popover text-popover-foreground outline-none',
        className,
      )}
      {...props}
    >
      <div aria-hidden className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-muted" />
      <div className="overflow-y-auto px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
    </Primitive.Content>
  </Primitive.Portal>
);

export const DrawerTitle = ({ className, ...props }: ComponentProps<typeof Primitive.Title>) => (
  <Primitive.Title className={cn('text-base font-semibold', className)} {...props} />
);

export const DrawerDescription = ({ className, ...props }: ComponentProps<typeof Primitive.Description>) => (
  <Primitive.Description className={cn('text-13 text-muted-foreground', className)} {...props} />
);
