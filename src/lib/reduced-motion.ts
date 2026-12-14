// DESIGN §9 motion: with «reducir movimiento» nothing moves and nothing waits for an animation.
/** Whether the person asked the system for less motion (read at the moment it matters, never cached). */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
