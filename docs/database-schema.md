# SensoryPalate Database Schema Draft

## Purpose

SensoryPalate will use Supabase as its backend platform. Supabase provides a
hosted PostgreSQL database, authentication, and a generated Data API that can be
used by the Expo application.

The first MVP migration is `supabase/migrations/202610070001_user_data.sql`.
It implements preferences, allergies and fridge storage, using `auth.users`
directly. It was applied to the shared project on October 7, 2026. See `docs/supabase-setup.md` for the
implemented contract and setup steps. The full catalog/profile design below
remains a proposal for later migrations, not the current database definition.

## Current UI contract

The shared TypeScript types are defined in `src/types/models.ts`.

### User preferences

The current Preferences screen uses these values:

- Energy level: `Low`, `Medium`, or `High`
- Dexterity: `Limited`, `Moderate`, or `Full`
- Precision tolerance: `Low`, `Medium`, or `High`
- Allergies: `Dairy`, `Gluten`, `Nuts`, `Shellfish`, `Eggs`, or `Soy`

### Virtual fridge

The current Virtual Fridge screen uses `name`, positive `quantity`, and
`preparationState` (`whole`, `pre-cut`, `cooked`, or `frozen`). `unit` is optional.
The first migration stores free-text names to match this UI. A later catalog
migration can map these names to canonical ingredient IDs.

### Recipes

The current Recipe UI expects a title, overview, ingredient list, and ordered
instructions. Preparation time, cooking time, allergens, and accessibility
features are included for later filtering and ranking.

## Proposed PostgreSQL tables

### `profiles`

Stores application-specific information for a Supabase Auth user.

| Column         | Type          | Notes                                    |
| -------------- | ------------- | ---------------------------------------- |
| `id`           | `uuid`        | Primary key; references `auth.users(id)` |
| `display_name` | `text`        | Optional display name                    |
| `created_at`   | `timestamptz` | Defaults to the current time             |
| `updated_at`   | `timestamptz` | Updated when the profile changes         |

### `user_preferences`

One preference record per user.

| Column                | Type          | Notes                                  |
| --------------------- | ------------- | -------------------------------------- |
| `user_id`             | `uuid`        | Primary key; references `profiles(id)` |
| `energy_level`        | `text`        | `Low`, `Medium`, or `High`             |
| `dexterity_level`     | `text`        | `Limited`, `Moderate`, or `Full`       |
| `precision_tolerance` | `text`        | `Low`, `Medium`, or `High`             |
| `updated_at`          | `timestamptz` | Defaults to the current time           |

### `allergens`

Canonical allergen values used by users and ingredients.

| Column | Type     | Notes                 |
| ------ | -------- | --------------------- |
| `id`   | `bigint` | Generated primary key |
| `name` | `text`   | Unique canonical name |

### `user_allergies`

Many-to-many relationship between users and allergens.

| Column        | Type     | Notes                      |
| ------------- | -------- | -------------------------- |
| `user_id`     | `uuid`   | References `profiles(id)`  |
| `allergen_id` | `bigint` | References `allergens(id)` |

The pair `(user_id, allergen_id)` should be the primary key.

### `ingredients`

Canonical ingredient names shared by recipes and virtual fridges.

| Column | Type     | Notes                             |
| ------ | -------- | --------------------------------- |
| `id`   | `bigint` | Generated primary key             |
| `name` | `text`   | Unique normalized ingredient name |

### `ingredient_allergens`

Records which allergens may be present in an ingredient.

| Column          | Type     | Notes                        |
| --------------- | -------- | ---------------------------- |
| `ingredient_id` | `bigint` | References `ingredients(id)` |
| `allergen_id`   | `bigint` | References `allergens(id)`   |

The pair `(ingredient_id, allergen_id)` should be the primary key.

### `fridge_items`

Stores the ingredients available to each user.

| Column          | Type          | Notes                          |
| --------------- | ------------- | ------------------------------ |
| `id`            | `uuid`        | Generated primary key          |
| `user_id`       | `uuid`        | References `profiles(id)`      |
| `ingredient_id` | `bigint`      | References `ingredients(id)`   |
| `quantity`      | `numeric`     | Optional; must not be negative |
| `unit`          | `text`        | Optional measurement unit      |
| `created_at`    | `timestamptz` | Defaults to the current time   |

The pair `(user_id, ingredient_id)` should be unique for the initial MVP.

### `recipes`

Stores the top-level recipe record.

| Column         | Type          | Notes                          |
| -------------- | ------------- | ------------------------------ |
| `id`           | `uuid`        | Generated primary key          |
| `title`        | `text`        | Required                       |
| `overview`     | `text`        | Required description           |
| `prep_minutes` | `integer`     | Required; must not be negative |
| `cook_minutes` | `integer`     | Required; must not be negative |
| `source_url`   | `text`        | Optional provenance link       |
| `created_at`   | `timestamptz` | Defaults to the current time   |

### `recipe_ingredients`

Many-to-many relationship between recipes and ingredients.

| Column          | Type      | Notes                        |
| --------------- | --------- | ---------------------------- |
| `recipe_id`     | `uuid`    | References `recipes(id)`     |
| `ingredient_id` | `bigint`  | References `ingredients(id)` |
| `quantity`      | `numeric` | Optional                     |
| `unit`          | `text`    | Optional                     |
| `sort_order`    | `integer` | Preserves display order      |

The pair `(recipe_id, ingredient_id)` should be the primary key.

### `recipe_steps`

Stores ordered recipe instructions.

| Column        | Type      | Notes                     |
| ------------- | --------- | ------------------------- |
| `recipe_id`   | `uuid`    | References `recipes(id)`  |
| `step_number` | `integer` | Starts at 1               |
| `instruction` | `text`    | Required instruction text |

The pair `(recipe_id, step_number)` should be the primary key.

### `recipe_accessibility_features`

Stores features used to screen and rank recipes for a user's current capacity.

| Column               | Type      | Notes                                 |
| -------------------- | --------- | ------------------------------------- |
| `recipe_id`          | `uuid`    | Primary key; references `recipes(id)` |
| `energy_required`    | `text`    | `Low`, `Medium`, or `High`            |
| `dexterity_required` | `text`    | `Limited`, `Moderate`, or `Full`      |
| `precision_required` | `text`    | `Low`, `Medium`, or `High`            |
| `step_count`         | `integer` | Must not be negative                  |
| `action_count`       | `integer` | Must not be negative                  |
| `tool_count`         | `integer` | Must not be negative                  |
| `multitasking_count` | `integer` | Must not be negative                  |

## Relationships

```text
auth.users
└── profiles
    ├── user_preferences
    ├── user_allergies ── allergens
    └── fridge_items ── ingredients

recipes
├── recipe_steps
├── recipe_ingredients ── ingredients ── ingredient_allergens ── allergens
└── recipe_accessibility_features
```

## Filtering and ranking order

Recipe selection should use clear priority tiers:

1. Exclude recipes containing a user's allergens. This is a hard safety filter,
   not a weighted preference.
2. Calculate how many required ingredients are present in the user's fridge.
3. Rank the remaining recipes using accessibility features and the user's
   energy, dexterity, and precision preferences.

## Row Level Security plan

- Users may read and update only their own profile, preferences, allergies, and
  fridge items.
- Authenticated users may read the shared recipe and ingredient catalog.
- Normal application users may not directly modify the shared recipe catalog.
- Every public table must have Row Level Security enabled before the mobile app
  connects to real user data.
- The Expo application must use the Supabase publishable key. A secret or
  service-role key must never be included in the application bundle.

## Proposed implementation order

1. Review this contract with the Preferences, Fridge, and Recipe UI owners.
2. Create the initial SQL migration with constraints, indexes, and RLS policies.
3. Add seed allergens, ingredients, and a small set of recipes.
4. Generate Supabase TypeScript database types.
5. Add the Expo Supabase client and replace local placeholder data gradually.
