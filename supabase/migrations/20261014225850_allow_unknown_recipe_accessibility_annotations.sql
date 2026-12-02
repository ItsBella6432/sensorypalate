alter table public.recipes
  alter column difficulty drop not null,
  alter column energy drop not null,
  alter column dexterity drop not null,
  alter column "precision" drop not null,
  alter column chopping drop not null;
