# Supabase user-data setup

## Status

The first migration was applied to the shared Supabase project on October 7, 2026. The cloud Data API recognizes all four tables and denies anonymous reads.
The backend provides email/password signup, signin, signout, session handling,
and cloud preferences/fridge data functions. Teammates' screens, navigation and
Preferences context are unchanged and are not wired to these functions yet.
Authenticated hosted persistence still needs testing with confirmed user accounts.

## Configure a shared project

1. In Supabase, create or select the team's project. Choose an organization and
   plan with the team; do not create duplicate projects for each developer.
2. Apply every file in `supabase/migrations/` in name order (SQL Editor or CLI).
   A new project needs both the original user-data migration and
   `202610150001_preference_scale.sql`.
3. Copy `.env.example` to `.env.local`. Fill in the project URL and publishable
   key from the project's Connect dialog. Never put a secret/service-role key
   in an `EXPO_PUBLIC_` variable. Restart Expo after changing environment values.
4. The frontend owner can call `signUp`, `signIn`, and `signOut` from
   `src/backend/auth.ts` in their account UI. Email confirmation is enabled.
   If signup returns no session, confirm the email before signing in.
5. `AuthProvider` and `useAuth` from `src/backend/auth-context.tsx` are optional
   integration helpers. They are not mounted in the current root layout.
6. The Preferences owner can use `loadPreferences(userId)` and
   `savePreferences(preferences, userId)`. The Fridge owner can use
   `loadFridgeItems(userId)`, `addFridgeItem(item, userId)`,
   `removeFridgeItem(itemId, userId)`, and `clearFridgeItems(userId)`.
   Show success after the promise resolves, show failures and prevent duplicate
   submissions. Use database-returned UUIDs instead of device timestamp IDs.
7. On signout/account change, clear cached data and screen drafts before loading
   the new user's records. Requests pin the account token so pending requests
   cannot write into a different account. Pass the expected authenticated user
   ID, not an arbitrary UI-entered ID. The server also enforces RLS ownership.
   Do not automatically upload old device-local preferences to another account.

## Field contract

- `UserPreferences` comes from `src/preferences/types.ts`; the field is `dexterity`.
  Energy, dexterity, and precision are stored and shown as 1-10.
- `FridgeItem` comes from `src/types/models.ts`; fields are `id`, `name`, `quantity`,
  `preparationState`, and optional `unit`. User IDs are attached by the data layer.
- UI preparation values map to the SQL `preparation_state` column unchanged.
- SQL allergy values are the six current UI options. Preferences and allergies
  save together in one transaction through `save_user_preferences`.
- Recipe catalog tables remain in the design document for a later migration.

## Verification

Run `node scripts/test-user-data-db.mjs`. This uses an isolated in-memory
PostgreSQL (PGlite) with a test-only `auth.users`/`auth.uid()` fixture, applies the
real migration, and verifies validation, rollback, deletion and RLS isolation.
It does not test hosted Supabase Auth, PostgREST, or the UI.

After configuring the real project, also verify:

1. Sign in as user A. Save preferences and add a fridge item.
2. Restart the app and confirm both load from Supabase.
3. Sign out, then sign in as B. A's preferences and ingredients must not appear.
4. Attempt to read/update A's rows using B's session. RLS must reject the write
   and return no A rows on reads. Anonymous requests must have no user-data access.
5. Save an invalid allergy and verify the previous preferences/allergies survive.

References: [React Native Auth](https://supabase.com/docs/guides/auth/quickstarts/react-native),
[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
