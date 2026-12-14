import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold cursor-pointer transition-all active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:text-ink-faint [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // La acción principal de la vista (una sola): píldora índigo (DESIGN §7, dirección B).
        default:
          "bg-accent-brand text-accent-brand-foreground shadow-soft hover:brightness-95 disabled:bg-paper-sunk disabled:shadow-none dark:disabled:bg-paper-edge",
        // Solo destructivas con confirmación.
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:bg-paper-sunk dark:disabled:bg-paper-edge",
        outline:
          "border border-hairline bg-card text-ink shadow-soft hover:bg-paper-edge disabled:border-hairline disabled:bg-paper-sunk disabled:shadow-none dark:disabled:bg-paper-edge",
        // Secundaria suave (dirección B: nunca tinta llena como segunda primaria, X5).
        secondary: "bg-paper-sunk text-ink hover:bg-paper-edge disabled:text-ink-faint",
        ghost: "text-ink hover:bg-paper-edge",
        link: "h-auto px-0 text-blue underline-offset-4 hover:underline",
      },
      size: {
        // Alto 44 en celular, 40 desde md; `sm` 36 desde md (DESIGN §7).
        default: "h-11 px-5 md:h-10",
        sm: "h-11 px-4 text-xs md:h-9",
        lg: "h-11 px-6",
        icon: "h-11 w-11 md:h-10 md:w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
