create table results (
  id uuid primary key default gen_random_uuid(),
  winner text not null check (char_length(btrim(winner)) between 1 and 80),
  faction text not null check (char_length(btrim(faction)) between 1 and 80)
);

select appfold_sync('results');

create index results_newest on results (created_at desc, id desc);

comment on table results is 'appfold:shared - The club victory ledger. One row per recorded Root game, with only the winner name and winning faction.';
