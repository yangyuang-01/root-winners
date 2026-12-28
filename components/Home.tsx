import { useEffect, useRef, useState } from "react";
import { ArtCredit, choices, FactionArt, FactionTile } from "./factions";
import ResultDrawer from "./ResultDrawer";
import Standings from "./Standings";
import { useAppShell } from "./ui/app-shell";
import { Button } from "./ui/button";
import { List, ListItem } from "./ui/list";
import { Skeleton } from "./ui/skeleton";

interface Result {
  id: string;
  winner: string;
  faction: string;
  created_at: string;
}

const query = { order: { created_at: -1, id: -1 } } as const;

function recordedDate(value: string) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function History({ rows, onOpen }: { rows: Result[]; onOpen: (button: HTMLButtonElement, row: Result) => void }) {
  return (
    <List aria-label="Results history">
      {rows.map((row) => (
        <ListItem key={row.id} className="items-stretch p-0 pr-3.5" chevron={false}
          onClick={(event) => onOpen(event.currentTarget, row)}
          leading={<FactionArt name={row.faction} className="h-full min-h-19 w-19 border-r-2" />}
          title={<span className="block font-display text-[1.375rem] leading-none wrap-anywhere md:text-2xl whitespace-normal">{row.winner}</span>}
          description={<span className="mt-1 block wrap-anywhere">{row.faction}</span>}
          trailing={<time dateTime={row.created_at} className="max-w-17 text-right text-sm md:max-w-none">{recordedDate(row.created_at)}</time>}
        />
      ))}
    </List>
  );
}

export default function Home() {
  const { push } = useAppShell();
  const [rows, setRows] = useState<Result[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [initialFaction, setInitialFaction] = useState<string | null>(null);
  const [editing, setEditing] = useState<Result | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const addButton = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let active = true;
    let answered = false;
    const stop = AppFold.db.watch<Result>("results", query, (results) => {
      answered = true;
      setRows(results);
      setLoadError(false);
    });
    AppFold.db.select<Result>("results", query).then((results) => {
      if (active && !answered) setRows(results);
    }).catch(() => {
      if (active && !answered) setLoadError(true);
    });
    return () => { active = false; stop(); };
  }, [attempt]);

  function start(button: HTMLButtonElement, faction = "") {
    opener.current = button;
    setInitialFaction(faction);
  }

  function edit(button: HTMLButtonElement, row: Result) {
    opener.current = button;
    setEditing(row);
  }

  function close() {
    setInitialFaction(null);
    setEditing(null);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus();
      else addButton.current?.focus();
    });
  }

  async function save(winner: string, faction: string) {
    const result = await AppFold.db.insert<Result>("results", { winner, faction });
    setRows((current) => current?.some((row) => row.id === result.id) ? current : [result, ...(current ?? [])]);
    close();
  }

  async function change(id: string, winner: string, faction: string) {
    await AppFold.db.update("results", id, { winner, faction });
    setRows((current) => current?.map((row) => row.id === id ? { ...row, winner, faction } : row) ?? null);
    close();
  }

  async function remove(id: string) {
    await AppFold.db.remove("results", id);
    setRows((current) => current?.filter((row) => row.id !== id) ?? null);
    close();
  }

  const drawer = editing ? (
    <ResultDrawer record={editing} onClose={close}
      onSave={(winner, faction) => change(editing.id, winner, faction)} onDelete={() => remove(editing.id)} />
  ) : initialFaction !== null && <ResultDrawer initialFaction={initialFaction} onClose={close} onSave={save} />;

  if (rows?.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pt-2">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-5xl leading-none">Root Winners</h1>
          <p className="text-lg">Who won, and with which faction? Pick the winning faction to record your first game.</p>
        </div>
        <div className="grid grid-cols-4 gap-2 md:grid-cols-7">
          {choices.map(({ value, name, short }) => (
            <Button key={value} variant="outline" className="h-auto min-w-0 flex-col gap-0 overflow-hidden bg-card p-0 text-card-foreground"
              aria-label={`Record a win with ${name}`} onClick={(event) => start(event.currentTarget, value)}>
              <FactionTile value={value} short={short} />
            </Button>
          ))}
        </div>
        <Button ref={addButton} className="h-12 md:self-start" onClick={(event) => start(event.currentTarget)}>Record a win</Button>
        <ArtCredit />
        {drawer}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex min-h-11 flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="font-display text-[2rem] leading-none whitespace-nowrap md:text-4xl">Root Winners</h1>
        {rows && (
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Button variant="outline" className="h-11 bg-card text-card-foreground hover:bg-muted hover:text-card-foreground dark:bg-card dark:hover:bg-muted" onClick={() => push({ title: "Standings", content: <Standings /> })}>Standings</Button>
            <Button ref={addButton} className="h-11" onClick={(event) => start(event.currentTarget)}>Record a win</Button>
          </div>
        )}
      </div>
      {rows ? <History rows={rows} onOpen={edit} /> : loadError ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert">Results could not load.</p>
          <Button className="h-11" onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>Try again</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2" aria-label="Loading results">
          {[0, 1, 2, 3].map((n) => <Skeleton key={n} className="rough h-20" />)}
        </div>
      )}
      {rows && <ArtCredit />}
      {drawer}
    </div>
  );
}
