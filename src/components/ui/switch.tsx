import { cn } from '@/lib/utils';
import * as SwitchPrimitives from '@rn-primitives/switch';
import { Platform } from 'react-native';

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitives.Root>) {
  return (
    <SwitchPrimitives.Root
      className={cn(
        // Patched: 48 by 28 with a 24 thumb, near the platforms' own switches; the published 32 by 18 is a web size.
        'flex h-7 w-12 shrink-0 flex-row items-center rounded-full border border-transparent shadow-sm shadow-black/5',
        Platform.select({
          web: 'focus-visible:border-ring focus-visible:ring-ring/50 peer inline-flex outline-none transition-all focus-visible:ring-[3px] disabled:cursor-not-allowed',
        }),
        // Patched: the published off track (input) all but vanished on a card; this clears 3:1 against the card and the thumb.
        props.checked ? 'bg-primary' : 'bg-muted-foreground dark:bg-muted-foreground/60',
        props.disabled && 'opacity-50',
        className
      )}
      // Patched: the 28-tall switch reaches Android's 48 dp target on its own, overridable.
      hitSlop={10}
      {...props}>
      <SwitchPrimitives.Thumb
        className={cn(
          'bg-background size-6 rounded-full transition-transform',
          Platform.select({
            web: 'pointer-events-none block ring-0',
          }),
          props.checked
            ? 'dark:bg-primary-foreground translate-x-5.5'
            : 'dark:bg-foreground translate-x-0'
        )}
      />
    </SwitchPrimitives.Root>
  );
}

export { Switch };
