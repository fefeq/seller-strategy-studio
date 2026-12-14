import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** NK-0168: an icon is always paired with its visible text. Sizes: 16 px in buttons, 20 px in nav; stroke 1.75. */
export const ICON_SIZE = { button: 16, nav: 20 } as const;
export const ICON_STROKE = 1.75;

/**
 * DESIGN §6 (specs/ui-amigable D11): an icon inside an area circle is 16 px in the 28 px circle (sidebar) and 20 px in
 * the 36 px one («Hoy»). The circle's colours come from the caller (`area-N-soft` + `area-N`, or filled when active).
 */
export const ICON_CIRCLE = {
  sm: { box: 28, icon: 16, className: "size-7" },
  lg: { box: 36, icon: 20, className: "size-9" },
} as const;

export function IconText({
  icon: Icon,
  children,
  size = "button",
  circle,
  circleClassName,
  className,
}: {
  icon: LucideIcon;
  children: ReactNode;
  size?: keyof typeof ICON_SIZE;
  /** Puts the icon inside an area circle; the circle sets the icon size and `size` is ignored. */
  circle?: keyof typeof ICON_CIRCLE;
  circleClassName?: string;
  className?: string;
}) {
  if (circle) {
    const c = ICON_CIRCLE[circle];
    return (
      <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
        <span
          data-icon-circle
          aria-hidden="true"
          className={`flex ${c.className} shrink-0 items-center justify-center rounded-full ${circleClassName ?? ""}`}
        >
          <Icon aria-hidden size={c.icon} strokeWidth={ICON_STROKE} className="shrink-0" />
        </span>
        <span>{children}</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ""}`}>
      <Icon aria-hidden size={ICON_SIZE[size]} strokeWidth={ICON_STROKE} className="shrink-0" />
      <span>{children}</span>
    </span>
  );
}
