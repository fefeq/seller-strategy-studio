import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** `why` is the one-line «para qué te lo pido»: say what the data feeds, never more than one sentence. */
export function Field({
  label,
  why,
  children,
}: {
  label: string;
  why?: string;
  children: ReactNode;
}) {
  const auto = useId();
  // The label is tied to its control (htmlFor/id) so it is its accessible name. Only a lone Input or Textarea is
  // wired: other children (comboboxes, groups, switches) keep their own naming. A child that brings its own id keeps it.
  const child = isValidElement(children) ? (children as ReactElement<{ id?: string }>) : null;
  const wired = child && (child.type === Input || child.type === Textarea) ? child : null;
  const id = wired ? (wired.props.id ?? auto) : undefined;
  return (
    <div className="space-y-1">
      <Label className="eyebrow" htmlFor={id}>
        {label}
      </Label>
      {wired ? cloneElement(wired, { id }) : children}
      {why && <p className="text-xs text-muted-foreground">{why}</p>}
    </div>
  );
}

export function Pick({
  value,
  options,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: {
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  return (
    <NativeSelect
      aria-label={ariaLabel}
      disabled={disabled}
      className="w-full"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    >
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </NativeSelect>
  );
}

/**
 * A Pick that saves on change (specs/tanda-feedback-fede CA2): shows the choice at once, so arrow keys do not bounce
 * back while the save is on its way, and returns to the saved value if it fails (the caller says why).
 */
export function SavedPick({
  value,
  onSave,
  ...rest
}: {
  value: string;
  options: Record<string, string>;
  onSave: (v: string) => Promise<boolean>;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef(0);
  const latest = useRef(0);
  useEffect(() => {
    if (!pending.current) setDraft(null);
  }, [value]);
  async function change(v: string) {
    setDraft(v);
    const turn = ++latest.current;
    pending.current++;
    const ok = await onSave(v);
    pending.current--;
    if (!ok && turn === latest.current) setDraft(null);
  }
  return <Pick {...rest} value={draft ?? value} onChange={change} />;
}
