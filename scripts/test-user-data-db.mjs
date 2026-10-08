import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const alice = '00000000-0000-0000-0000-000000000001';
const bob = '00000000-0000-0000-0000-000000000002';
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    grant usage on schema public, auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    insert into auth.users values ('${alice}'), ('${bob}');
  `);
  await db.exec(
    await readFile(
      new URL(
        '../supabase/migrations/202610070001_user_data.sql',
        import.meta.url
      ),
      'utf8'
    )
  );
  async function asUser(id, callback) {
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      id,
    ]);
    try {
      await callback();
    } finally {
      await db.exec('reset role');
    }
  }
  async function save(energy, allergies) {
    await db.query('select public.save_user_preferences($1,$2,$3,$4::text[])', [
      energy,
      'Moderate',
      'Medium',
      allergies,
    ]);
  }
  async function ownAllergies() {
    return (
      await db.query(
        'select allergen_name from public.user_allergies order by allergen_name'
      )
    ).rows.map((row) => row.allergen_name);
  }
  await asUser(alice, async () => {
    await save('Low', ['Dairy', 'Dairy', 'Soy']);
    assert.deepEqual(await ownAllergies(), ['Dairy', 'Soy']);
    await assert.rejects(save('High', ['Unknown']), /foreign key/i);
    assert.equal(
      (await db.query('select energy_level from public.user_preferences'))
        .rows[0].energy_level,
      'Low'
    );
    assert.deepEqual(await ownAllergies(), ['Dairy', 'Soy']);
    await assert.rejects(save('Invalid', []), /check constraint/i);
    await assert.rejects(save('Low', null), /array/i);
    await db.query(
      'insert into public.fridge_items (user_id,name,quantity,preparation_state) values ($1,$2,2,$3)',
      [alice, 'Carrot', 'pre-cut']
    );
    await assert.rejects(
      db.query(
        'insert into public.fridge_items (user_id,name) values ($1,$2)',
        [alice, ' carrot ']
      ),
      /unique/i
    );
    for (const qty of [0, -1, 'NaN', 'Infinity']) {
      await assert.rejects(
        db.query(
          'insert into public.fridge_items (user_id,name,quantity) values ($1,$2,$3)',
          [alice, 'Invalid', qty]
        ),
        /check constraint/i
      );
    }
    await assert.rejects(
      db.query(
        "insert into public.fridge_items (user_id,name,preparation_state) values ($1,'Bad','raw')",
        [alice]
      ),
      /check constraint/i
    );
    await assert.rejects(
      db.query(
        "insert into public.fridge_items (user_id,name) values ($1,'   ')",
        [alice]
      ),
      /check constraint/i
    );
    await assert.rejects(
      db.query(
        "insert into public.fridge_items (user_id,name) values ($1,'Spoof')",
        [bob]
      ),
      /row-level security/i
    );
    await assert.rejects(
      db.exec("insert into public.allergens values ('Fake')"),
      /permission denied/i
    );
  });
  await asUser(bob, async () => {
    for (const table of [
      'user_preferences',
      'user_allergies',
      'fridge_items',
    ]) {
      assert.equal(
        (await db.query(`select * from public.${table}`)).rows.length,
        0
      );
      assert.equal(
        (await db.query(`delete from public.${table} returning *`)).rows.length,
        0
      );
    }
    assert.equal(
      (
        await db.query(
          "update public.fridge_items set name='Stolen' returning *"
        )
      ).rows.length,
      0
    );
    await assert.rejects(
      db.query(
        "insert into public.user_preferences values ($1,'Low','Limited','Low')",
        [alice]
      ),
      /row-level security/i
    );
    await assert.rejects(
      db.query("insert into public.user_allergies values ($1,'Eggs')", [alice]),
      /row-level security/i
    );
    await save('High', []);
    assert.equal(
      (await db.query('select energy_level from public.user_preferences'))
        .rows[0].energy_level,
      'High'
    );
    assert.equal(
      (await db.query('select * from public.allergens')).rows.length,
      6
    );
  });
  await asUser(alice, async () => {
    assert.equal(
      (await db.query('select * from public.fridge_items')).rows[0]
        .preparation_state,
      'pre-cut'
    );
    await save('Medium', []);
    assert.deepEqual(await ownAllergies(), []);
    await db.exec('delete from public.fridge_items');
    assert.equal(
      (await db.query('select * from public.fridge_items')).rows.length,
      0
    );
    await db.query(
      "insert into public.fridge_items (user_id,name) values ($1,'Peas')",
      [alice]
    );
  });
  await db.exec('set role anon');
  try {
    await assert.rejects(
      db.exec('select * from public.fridge_items'),
      /permission denied/i
    );
    await assert.rejects(save('Low', []), /permission denied/i);
  } finally {
    await db.exec('reset role');
  }
  await db.query('delete from auth.users where id=$1', [alice]);
  for (const table of ['user_preferences', 'user_allergies', 'fridge_items']) {
    assert.equal(
      (
        await db.query(`select * from public.${table} where user_id=$1`, [
          alice,
        ])
      ).rows.length,
      0
    );
  }
  console.log(
    'PASS: migration, validation, atomic saves, allergy replacement, RLS, anonymous denial, and account deletion.'
  );
} finally {
  await db.close();
}
