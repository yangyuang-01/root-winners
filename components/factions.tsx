import { useState } from "react";

export const OTHER = "__other";

// `art` names a portrait at art/factions/<art>.webp. The pictures are not in this
// repository: Root's art belongs to Leder Games. See the README to add your own.
export const factions = [
  { name: "Marquise de Cat", short: "Marquise", art: "marquise" },
  { name: "Eyrie Dynasties", short: "Eyrie", art: "eyrie" },
  { name: "Woodland Alliance", short: "Alliance", art: "woodland" },
  { name: "Vagabond", short: "Vagabond", art: "vagabond" },
  { name: "Riverfolk Company", short: "Riverfolk", art: "riverfolk" },
  { name: "Lizard Cult", short: "Lizard Cult", art: "cult" },
  { name: "Underground Duchy", short: "Duchy", art: "duchy" },
  { name: "Corvid Conspiracy", short: "Corvids", art: "corvid" },
  { name: "Lord of the Hundreds", short: "Hundreds", art: "warlord" },
  { name: "Keepers in Iron", short: "Keepers", art: "keepers" },
  { name: "Lilypad Diaspora", short: "Diaspora", art: "diaspora" },
  { name: "Twilight Council", short: "Council", art: "council" },
  { name: "Knaves of the Deepwood", short: "Knaves", art: "knaves" },
];

/** What the picker offers: every faction, then one the club names itself. */
export const choices = [
  ...factions.map(({ name, short }) => ({ value: name, name, short })),
  { value: OTHER, name: "Other faction", short: "Other" },
];

/** A faction's portrait, filling the box it is given. With no picture it shows the faction's initial, or "?" for one the club named itself. */
export function FactionArt({ name, className = "" }: { name: string; className?: string }) {
  const faction = factions.find((option) => option.name === name);
  const [missing, setMissing] = useState<string>();
  return faction && faction.art !== missing ? (
    <img src={`art/factions/${faction.art}.webp`} alt="" onError={() => setMissing(faction.art)} className={`bg-muted object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`grid place-items-center bg-muted font-display text-3xl text-muted-foreground ${className}`}>{faction ? faction.short[0] : "?"}</span>
  );
}

/** The face of a picker tile: the portrait over the faction's short name. */
export function FactionTile({ value, short }: { value: string; short: string }) {
  return (
    <>
      <FactionArt name={value} className="aspect-4/3 w-full" />
      <span className="block w-full border-t-2 px-0.5 py-1 text-center text-xs leading-4 font-bold">{short}</span>
    </>
  );
}

/** Whose pictures these are, said once, at the end of the main screen. */
export function ArtCredit() {
  return (
    <p className="text-center text-xs text-foreground/80">
      Faction art is by Kyle Ferrin, © Leder Games. This is an unofficial fan project.
    </p>
  );
}
