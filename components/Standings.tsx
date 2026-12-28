import { useEffect, useState } from "react";
import { FactionArt, factions } from "./factions";
import { Button } from "./ui/button";
import { List, ListItem } from "./ui/list";
import { Skeleton } from "./ui/skeleton";

interface Win {
  id: string;
  winner: string;
  faction: string;
}

interface Tally {
  name: string;
  wins: number;
  /** What the wins were made of, most first: a player's factions, a faction's players. */
  by: [name: string, wins: number][];
}

// Every win counts, so ask for as many as one read gives; the default is 100.
const query = { order: { created_at: -1, id: -1 }, limit: 500 } as const;

// Names are typed by hand each time: "yuang " and "Yuang" are one player.
const keyOf = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();

// Three full faction names do not fit a phone's row; their short ones do.
const shortOf = (name: string) => factions.find((option) => option.name === name)?.short ?? name;

/** Wins per name, most first. Rows come newest first, so the newest spelling is the one shown. */
function tally(rows: Win[], of: "winner" | "faction", by: "winner" | "faction"): Tally[] {
  const groups = new Map<string, { name: string; wins: number; by: Map<string, [string, number]> }>();
  for (const row of rows) {
    const group = groups.get(keyOf(row[of])) ?? { name: row[of].trim(), wins: 0, by: new Map() };
    const part = group.by.get(keyOf(row[by])) ?? [row[by].trim(), 0];
    part[1] += 1;
    group.wins += 1;
    group.by.set(keyOf(row[by]), part);
    groups.set(keyOf(row[of]), group);
  }
  return [...groups.values()]
    .map((group) => ({ ...group, by: [...group.by.values()].sort((a, b) => b[1] - a[1]) }))
    .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));
}

function Board({ title, tallies, art }: { title: string; tallies: Tally[]; art: (row: Tally) => string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-2xl leading-none">{title}</h2>
      <List aria-label={title}>
        {tallies.map((row) => (
          <ListItem key={keyOf(row.name)} className="items-stretch p-0 pr-4"
            leading={
              <>
                {/* Equal wins share a place. */}
                <span className="w-11 text-center font-display text-2xl text-card-foreground">
                  {tallies.findIndex((other) => other.wins === row.wins) + 1}
                </span>
                <FactionArt name={art(row)} className="h-full min-h-19 w-19 border-x-2" />
              </>
            }
            title={<span className="block font-display text-[1.375rem] leading-none wrap-anywhere whitespace-normal">{row.name}</span>}
            description={<span className="mt-1 block">{row.by.slice(0, 3).map(([name, wins]) => `${shortOf(name)} ${wins}`).join(", ")}</span>}
            trailing={
              <span className="flex flex-col items-center">
                <span className="font-display text-3xl leading-none text-card-foreground">{row.wins}</span>
                <span className="text-xs">{row.wins === 1 ? "win" : "wins"}</span>
              </span>
            }
          />
        ))}
      </List>
    </section>
  );
}

/** Opened from the results screen; it watches the wins itself, so it stays right while open. */
export default function Standings() {
  const [rows, setRows] = useState<Win[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let answered = false;
    const stop = AppFold.db.watch<Win>("results", query, (results) => {
      answered = true;
      setRows(results);
      setLoadError(false);
    });
    AppFold.db.select<Win>("results", query).then((results) => {
      if (active && !answered) setRows(results);
    }).catch(() => {
      if (active && !answered) setLoadError(true);
    });
    return () => { active = false; stop(); };
  }, [attempt]);

  if (!rows && loadError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert">Standings could not load.</p>
        <Button className="h-11" onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>Try again</Button>
      </div>
    );
  }
  if (!rows) {
    return (
      <div className="flex flex-col gap-2" aria-label="Loading standings">
        {[0, 1, 2, 3].map((n) => <Skeleton key={n} className="rough h-20" />)}
      </div>
    );
  }
  if (rows.length === 0) return <p>No wins recorded yet.</p>;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7">
      <Board title="Players" tallies={tally(rows, "winner", "faction")} art={(row) => row.by[0][0]} />
      <Board title="Factions" tallies={tally(rows, "faction", "winner")} art={(row) => row.name} />
    </div>
  );
}
