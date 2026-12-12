import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useIsMobile } from '@/hooks/use-media-query';

/** Bottom-right on desktop, top on mobile (see DESIGN_SYSTEM.md). Colors come from the tokens. */
export const Toaster = (props: ToasterProps) => {
  const isMobile = useIsMobile();
  return (
    <Sonner
      position={isMobile ? 'top-center' : 'bottom-right'}
      toastOptions={{
        classNames: {
          toast: 'bg-popover! text-popover-foreground! border-border! rounded-lg! shadow-lg! text-13!',
          description: 'text-muted-foreground!',
          actionButton: 'bg-primary! text-primary-foreground!',
          cancelButton: 'bg-muted! text-muted-foreground!',
        },
      }}
      {...props}
    />
  );
};
