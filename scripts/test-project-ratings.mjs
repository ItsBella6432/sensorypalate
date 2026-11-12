import {readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {rankRecipes} from '../src/lib/recipe-ranking.ts';
const read=path=>readFile(new URL(path,import.meta.url),'utf8');
const {reviews}=JSON.parse(await read('../data/recipes/nhlbi-project-ratings.json'));
const snapshot=JSON.parse(await read('../data/recipes/catalog-audit-snapshot.json')).rows;
const names=(await readdir(new URL('../supabase/migrations',import.meta.url))).filter(n=>n.endsWith('_nhlbi_project_ratings_v1.sql'));
assert.equal(names.length,1);
const sql=await read('../supabase/migrations/'+names[0]);
async function fixture(){
 const db=new PGlite();
 await db.exec('create role anon;create role authenticated;create table recipes(id uuid primary key,title text,ingredients text[],steps text[],energy smallint,dexterity smallint,precision smallint,difficulty smallint,chopping boolean)');
 for(const r of reviews) await db.query('insert into recipes(id,title,ingredients,steps) values($1,$2,$3,$4)',[r.recipe_id,r.title,r.source_snapshot.ingredients,r.source_snapshot.steps]);
 for(const r of snapshot.filter(r=>!reviews.some(v=>v.recipe_id===r.id))) await db.query('insert into recipes values($1,$2,$3,$4,$5,$6,$7,5,false)',[r.id,r.title,r.ingredients,['Keep team steps'],r.energy,r.dexterity,r.precision]);
 return db;
}
test('25 adopted estimates enable preference matching, preserve teammates and invalidate on source change',async()=>{
 const db=await fixture();try{
 const before=(await db.query('select * from recipes order by id')).rows;
 await db.exec(sql);
 const after=(await db.query('select * from recipes order by id')).rows;
 assert.equal(after.length,29);
 for(const old of before){const r=after.find(x=>x.id===old.id);assert.deepEqual(r.ingredients,old.ingredients);assert.deepEqual(r.steps,old.steps);
 if(!reviews.some(x=>x.recipe_id===old.id)){const {rating_review,...rest}=r;assert.equal(rating_review,null);assert.deepEqual(rest,old);}}
 const rated=after.filter(r=>r.rating_review);
 assert.equal(rated.length,25);
 for(const r of rated){assert.equal(r.rating_review.independent_human_validation,false);assert([r.energy,r.dexterity,r.precision,r.difficulty].every(n=>Number.isInteger(n)&&n>=1&&n<=10));}
 const profiles=[3,5,10].map(n=>({capacity:n,count:rankRecipes(rated,{energyLevel:n,dexterity:n,precisionTolerance:n,allergies:[]}).length}));
 assert.equal(profiles[2].count,25);assert(profiles[1].count>0);console.log('Published-rating coverage:',JSON.stringify(profiles));
 assert.equal(rankRecipes(rated,{energyLevel:10,dexterity:10,precisionTolerance:10,allergies:['Dairy']}).length,0,'Unknown allergen coverage remains excluded');
 await db.query("update recipes set steps=array['Changed preparation'] where id=$1",[rated[0].id]);
 const changed=(await db.query('select * from recipes where id=$1',[rated[0].id])).rows[0];
 assert.equal(changed.energy,null);assert.equal(changed.rating_review.status,'stale_source');
 }finally{await db.close();}
});
test('source drift rejects the complete release without partial score changes',async()=>{
 const db=await fixture();try{
 await db.query("update recipes set steps=array['Concurrent edit'] where id=$1",[reviews.at(-1).recipe_id]);
 await assert.rejects(db.exec(sql),/Source or scores changed/);await db.exec('rollback');
 const result=(await db.query('select count(*)::int n from recipes where energy is not null')).rows[0];assert.equal(result.n,4);
 }finally{await db.close();}
});
