// A text field over a saved record (specs/tanda-feedback-fede CA3, DESIGN P14): it saves on blur or Enter and a refresh
// of the record never wipes what the person is typing.
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { mergeServerEdits } from "@/lib/merge-edits";

export function SavedInput({
  value,
  commit,
  ...rest
}: Omit<ComponentProps<typeof Input>, "value" | "defaultValue" | "onChange" | "onBlur"> & {
  value: string;
  /** What the field shows after leaving it (normalised, or the saved value) and, when it changed, the save. */
  commit: (raw: string) => { text: string; save?: () => Promise<boolean> };
}) {
  const [draft, setDraft] = useState(value);
  const server = useRef(value);
  useEffect(() => {
    const prev = server.current;
    server.current = value;
    setDraft((d) => mergeServerEdits({ d }, { d: prev }, { d: value }).d);
  }, [value]);
  async function leave(raw: string) {
    const { text, save } = commit(raw);
    setDraft(text);
    // A refused save goes back to what is stored, unless the person has typed something else meanwhile.
    if (save && !(await save())) setDraft((d) => (d === text ? server.current : d));
  }
  return (
    <Input
      {...rest}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => void leave(e.currentTarget.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
