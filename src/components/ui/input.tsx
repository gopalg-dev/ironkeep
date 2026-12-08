import { cn } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';

// Uniwind patch (docs/decisions.md, 2026-12-08): Uniwind has no `placeholder:` variant and no `placeholderClassName`;
// the placeholder colour goes through its `placeholderTextColorClassName` instead.
// Patched (docs/decisions.md, 2026-12-08): the outline is `border-outline` (3:1 on every surface; `border-input` read
// 1.3:1), a focused field takes a 2 dp ring-coloured border on native too, and the cursor and selection handles take
// the theme's ring colour instead of Android's teal.
function Input({
  className,
  placeholderTextColorClassName = 'accent-muted-foreground/50',
  cursorColorClassName = 'accent-ring',
  selectionHandleColorClassName = 'accent-ring',
  selectionColorClassName = 'accent-ring/30',
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      className={cn(
        'dark:bg-input/30 border-outline bg-background text-foreground flex h-10 w-full min-w-0 flex-row items-center rounded-md border px-3 py-1 text-base leading-5 shadow-sm shadow-black/5 sm:h-9',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
          ),
        Platform.select({
          web: cn(
            'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground outline-none transition-[color,box-shadow] md:text-sm',
            'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive'
          ),
          native: 'focus:border-2 focus:border-ring',
        }),
        className
      )}
      placeholderTextColorClassName={placeholderTextColorClassName}
      cursorColorClassName={cursorColorClassName}
      selectionHandleColorClassName={selectionHandleColorClassName}
      selectionColorClassName={selectionColorClassName}
      {...props}
    />
  );
}

export { Input };
