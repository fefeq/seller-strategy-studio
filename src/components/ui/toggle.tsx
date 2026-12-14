import * as React from "react";
import * as TogglePrimitive from "@radix-ui/react-toggle";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full border border-transparent text-sm font-medium text-ink-mid cursor-pointer transition-colors hover:bg-paper-edge hover:text-ink disabled:pointer-events-none disabled:cursor-not-allowed disabled:text-ink-faint data-[state=on]:border-accent-brand data-[state=on]:bg-accent-brand-soft data-[state=on]:text-ink [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        // Píldora de filtro (DESIGN §7): blanca con borde; activa = índigo suave con borde índigo.
        outline: "border-hairline-firm bg-card",
      },
      size: {
        default: "h-11 px-4 min-w-11 md:h-9",
        sm: "h-11 px-3 min-w-11 md:h-8",
        lg: "h-11 px-5 min-w-11 md:h-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const Toggle = React.forwardRef<
  React.ElementRef<typeof TogglePrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>
>(({ className, variant, size, ...props }, ref) => (
  <TogglePrimitive.Root
    ref={ref}
    className={cn(toggleVariants({ variant, size, className }))}
    {...props}
  />
));

Toggle.displayName = TogglePrimitive.Root.displayName;

export { Toggle, toggleVariants };
