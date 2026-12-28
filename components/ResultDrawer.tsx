import { useRef, useState, type FormEvent } from "react";
import { choices, factions, FactionTile, OTHER } from "./factions";
import { Button } from "./ui/button";
import { Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "./ui/drawer";
import { Field, FieldError, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

export default function ResultDrawer({ initialFaction = "", record, onClose, onSave, onDelete }: {
  initialFaction?: string;
  /** The record being changed; without it the drawer records a new win. */
  record?: { winner: string; faction: string };
  onClose: () => void;
  onSave: (winner: string, faction: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const custom = record && !factions.some(({ name }) => name === record.faction);
  const [winner, setWinner] = useState(record?.winner ?? "");
  const [pick, setPick] = useState(custom ? OTHER : record?.faction ?? initialFaction);
  const [other, setOther] = useState(custom ? record.faction : "");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const faction = (pick === OTHER ? other : pick).trim();

  async function run(action: () => Promise<void>, failure: string) {
    if (locked.current) return;
    locked.current = true;
    setError("");
    setSaving(true);
    try {
      await action();
    } catch {
      setError(failure);
      locked.current = false;
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!winner.trim() || !faction) return;
    void run(() => onSave(winner.trim(), faction), "The result could not be saved. Your entries are still here. Try again.");
  }

  return (
    <Drawer open onOpenChange={(open) => { if (!open && !locked.current) onClose(); }} dismissible={!saving}>
      <DrawerContent aria-describedby={undefined} className="overflow-y-auto border-border data-[vaul-drawer-direction=bottom]:max-h-[94dvh] data-[vaul-drawer-direction=bottom]:border-t-2 md:max-h-[92dvh]">
        <DrawerHeader className="px-5 pt-4 pb-2 text-left! md:px-6 md:pt-6">
          <DrawerTitle className="font-display text-3xl leading-none">{record ? "Edit win" : "Record a win"}</DrawerTitle>
        </DrawerHeader>
        <form onSubmit={submit}>
          <FieldGroup className="gap-4 px-5 py-2 md:px-6">
            <Field>
              <FieldLabel htmlFor="winner">Winner name</FieldLabel>
              <Input id="winner" className="h-11" placeholder="Enter a name" value={winner} onChange={(e) => setWinner(e.target.value)} autoCapitalize="words" autoComplete="off" maxLength={80} required disabled={saving} />
            </Field>
            <fieldset disabled={saving} className="flex min-w-0 flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Winning faction</legend>
              {/* Real radio inputs under the tiles: arrow keys and screen readers work by themselves. */}
              <div className="grid grid-cols-4 gap-2 md:grid-cols-5">
                {choices.map(({ value, name, short }) => (
                  <label key={value} className="rough relative cursor-pointer overflow-hidden border-2 has-checked:bg-foreground has-checked:text-card has-checked:ring-3 has-checked:ring-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-primary">
                    <input type="radio" name="faction" value={value} aria-label={name} checked={pick === value} onChange={() => setPick(value)} className="sr-only" />
                    <FactionTile value={value} short={short} />
                  </label>
                ))}
              </div>
            </fieldset>
            {pick === OTHER && (
              <Field>
                <FieldLabel htmlFor="other-faction">Faction name</FieldLabel>
                <Input id="other-faction" className="h-11" value={other} onChange={(e) => setOther(e.target.value)} maxLength={80} required disabled={saving} />
              </Field>
            )}
            {error && <FieldError>{error}</FieldError>}
          </FieldGroup>
          {/* Asked here, in place: the app frame blocks confirm(). The keys keep the two
              footers' buttons apart: reused, Keep it turned into Save mid-click and submitted. */}
          {confirming && onDelete ? (
          <DrawerFooter key="confirm" className="grid grid-cols-2 px-5 md:px-6">
            <p role="alert" className="col-span-2">Delete {record?.winner}'s win? This can't be undone.</p>
            <Button type="button" variant="outline" className="h-11 bg-transparent" autoFocus onClick={() => setConfirming(false)} disabled={saving}>Keep it</Button>
            <Button type="button" variant="destructive" className="h-11 border-2 dark:bg-destructive/40" onClick={() => run(onDelete, "The win could not be deleted. Try again.")} disabled={saving}>Delete win</Button>
          </DrawerFooter>
          ) : (
          <DrawerFooter key="actions" className="grid grid-cols-[auto_1fr] px-5 md:px-6">
            <Button type="button" variant="outline" className="h-11 bg-transparent" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" className="h-11" disabled={!winner.trim() || !faction || saving}>
              {record ? "Save changes" : saving ? "Saving result..." : "Save result"}
            </Button>
            {onDelete && (
              <Button type="button" variant="link" className="col-span-2 h-11 text-destructive" onClick={() => { setError(""); setConfirming(true); }} disabled={saving}>Delete win</Button>
            )}
          </DrawerFooter>
          )}
        </form>
      </DrawerContent>
    </Drawer>
  );
}
