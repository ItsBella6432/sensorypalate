# Recipe database integration

The recipe list and detail screens use the existing public Supabase client with
SELECT-only queries on `public.recipes`. No schema, grants, auth, preferences,
or fridge behavior is changed. Existing database demo rows remain visible too.

`src/lib/recipes.ts` maps nullable database records into a separate `StoredRecipe`
display model; this is not the reviewed recommendation model in `src/types`.
Numeric ratings stay numeric or NULL; no conversion to low/medium/high, allergy
claims, or missing-data defaults is invented. Time is derived from the separate
hour/minute columns. The overview retains attribution and source URLs.

The list fetches 100 rows at a time in stable title/ID order, with no per-card
network requests. Details query one valid UUID and distinguish not-found from
failure. Navigation aborts stale requests; queries time out after 15 seconds and
offer retry. Empty tables do not fall back to hard-coded data.

Saved preferences are shown for context but are explicitly not applied. Allergy
and accessibility suitability remain unverified. The UI is a recipe browser,
not an allergy-safe recommendation system.

Focused data-layer tests (real Supabase client against a local HTTP fixture):

```sh
node --experimental-strip-types --test scripts/test-recipe-data.mjs
```

Live read-back verification:

```sh
node scripts/verify-nhlbi-recipes.mjs
```

## Verification (2026-10-14)

- Nine data-layer tests passed, covering nullable fields, list/UUID detail queries,
  missing IDs, empty data, API failure, and cancellation.
- ESLint passed for the integration files.
- Browser: 29 database recipes displayed; two distinct NHLBI recipe cards opened
  their matching UUID details; detail refresh retained the data; an absent UUID
  displayed the not-found state. Loading states were observed during requests.
- Full TypeScript checking still reports the two pre-existing errors in
  `src/components/themed-text.tsx` (`cardTitle`) and `src/constants/theme.ts`
  (`Colors.background`). No integration-file errors remain.
- No mobile/device or production-build verification was performed. Hook timeout
  and retry logic was reviewed, not directly exercised by hook tests. Pagination
  beyond 100 rows has not been exercised by the fixture (the hosted dataset has 29).
- Independent read-only code review found no Critical/Important issues.

No database mutation or permission change was performed as part of the page
integration. Git submission is separate from the runtime verification above.
