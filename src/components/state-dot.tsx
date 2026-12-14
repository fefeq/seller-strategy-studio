/** DESIGN P10: the colour of a state, always next to the word that names it. */
export function StateDot({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      data-state-dot
      className={`size-2 shrink-0 rounded-full ${className}`}
    />
  );
}
