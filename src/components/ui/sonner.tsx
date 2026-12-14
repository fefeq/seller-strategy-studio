import { useEffect } from "react";
import { Toaster as Sonner } from "sonner";
import { installSessionToastAction } from "@/lib/session-toast";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  useEffect(installSessionToastAction, []);
  return (
    <Sonner
      className="toaster group"
      // Toasts close themselves and can be closed by hand; they never pile up over the content.
      duration={5000}
      visibleToasts={3}
      closeButton
      mobileOffset={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-soft",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
