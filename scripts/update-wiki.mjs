import { readFileSync, writeFileSync } from 'node:fs';
import { ITEMS, itemName } from '../src/config/items.js';
import { RECIPES } from '../src/config/recipes.js';
import { toolName } from '../src/config/toolNeeds.js';
import { STRUCTURES, producesAt, intervalAt, holdsAt, PRODUCTION_PACE, yieldAt } from '../src/config/structures.js';
import { SECRETS } from '../src/config/secrets.js';
import { BOOK, BOOK_GROUPS, bookGroup, MILESTONES } from '../src/duilt/Collection.js';

// Regenerate registry reference tables without rewriting the hand-written guides.
const check = process.argv.includes('--check');
let stale = false;
const clean = value => String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
const table = (heads, rows) => [heads, heads.map(()=>'---'), ...rows].map(row => '| ' + row.map(clean).join(' | ') + ' |').join('\n');
const goods = value => Object.entries(value ?? {}).map(([id,n])=>`${n} ${itemName(id)}`).join(', ') || 'None';
const STATION_NAMES = { bleach_bucket: 'Wash Tub', masons_bench: "Mason's Bench", counter: "Carpenter's Table" };
const station = id => id === 'hand' ? 'Anywhere' : STATION_NAMES[id] ?? id.replaceAll('_',' ').replace(/\b\w/g, c=>c.toUpperCase());
function save(name, text) {
  const path = new URL('../docs/wiki/' + name, import.meta.url);
  const before = readFileSync(path,'utf8').replaceAll('\r\n','\n');
  if (before === text) return;
  if (check) { console.error('Outdated wiki: ' + name); stale = true; }
  else writeFileSync(path,text);
}
function section(name, marker, text) {
  const path = new URL('../docs/wiki/' + name, import.meta.url);
  const before = readFileSync(path,'utf8').replaceAll('\r\n','\n');
  const at = before.indexOf(marker);
  if (at < 0) throw new Error('Missing wiki marker: ' + marker);
  save(name, before.slice(0,at) + text);
}
section('crafting.md','## Every recipe',`## Every recipe\n\nGenerated from the current recipe registry by \`node scripts/update-wiki.mjs\`. Counts are per batch. Reusable tools stay in your bag. The recipe tile checks your age, available space, materials, tools and station. Research and temple recipes may have additional progress conditions.\n\n${[...new Set(RECIPES.map(r=>r.station))].map(where => `### ${station(where)}\n\n` + table(['Recipe / result','Ingredients','Reusable tools','Age','Condition'], RECIPES.filter(r=>r.station===where).map(r=>[r.study ? r.result : `${r.name} → ${r.output.count} ${itemName(r.output.id)}`,goods(r.inputs),(r.tools??[]).map(id=>toolName(id,itemName)).join(', ')||'—',r.age,[r.tier != null ? `Building level ${r.tier+1}` : '',r.needs==='water'?'Near water':'',r.future?'Read the Future Archive first':'',r.held?'Hold one first: the first lies in a goblin vault':'',r.ring?'Choosing one ring closes the other':'',r.study?'Research takes game days':''].filter(Boolean).join('; ')||'—']))).join('\n\n')}\n`);
const kinds = [ ['Materials',['raw']],['Made and built',['refined']],['Food',['food']],['Drinks',['drink']],['Tools and weapons',['tool']],['Armour',['armour']],['Gear',['gear']],['Rings',['ring']] ];
save('items.md',`# Items\n\nCurrent item reference, generated from the item registry by \`node scripts/update-wiki.mjs\`. See [Crafting](crafting.md) for exact ingredients and reusable tool requirements. Blocks found naturally can still be mined even when a processing recipe also exists.\n\n${kinds.map(([title,group])=>`## ${title}\n\n`+table(['Item','How to get it / use','Stack','Details'],ITEMS.filter(i=>group.includes(i.kind)).map(i=>[i.name,i.madeBy,i.stackTo,[i.feeds?`Restores ${i.feeds} hunger`:'',i.heals?`Heals ${i.heals} health`:'',i.wears?`Worn: ${i.wears}`:'',i.armour?`${i.armour} armour`:'',i.durability?`${i.durability} durability`:'',i.unlocks??''].filter(Boolean).join('; ')||'—']))).join('\n\n')}\n`);
save('buildings.md',`# Buildings\n\nBuild a design from the Buildings panel, or build by hand and claim its region. A claim only works when its room, materials and location meet the checks shown in the game. The claim fee below is separate from the blocks in a ready-made design. Use the panel's material preview for the design you selected.\n\nA building must be valid to work. Use Change it to repair or enlarge it. Evolve lists the next level's costs and work. Some requirements are met by adding actual blocks; others can be paid through Evolve. Quarry and mine levels follow the excavation. Saved houses keep their existing design.\n\n## Work Hall and larger designs\n\nThe Work Hall unlocks at Age 1. Assign villagers as Builders or Haulers, and deposit supplies for them. Builders walk to queued designs and place paid blocks over time, about 10 minutes for the biggest building with one builder. A building you place yourself goes up on its own in at most 15 minutes; haulers carry actual stacks to stores with space. Hunger, an obstructed route or a changed site pauses work. Work orders, reserved materials, hall supplies and carried goods save with the world.\n\nThe Timber homestead, Goods hall and Great workshop offer larger projects under the same claim types as their smaller counterparts. Cancel a queued build to recover its unspent materials. If your bag is full, the remainder stays available to collect later.\n\n## Production and storage\n\nBuildings produce while you play. Average output below is per **game day**, before settlers, skills, taxes and rounding. A game day lasts about fifteen minutes. Farms grow the crops planted in their panel; pens produce according to their animals. A granary stores harvest rather than growing it. A garrison trains spear guards on request rather than producing building materials.\n\nQuarries supply plain Stone at every level. Use [processing stations](crafting.md) to make finished stone. The Mine has five levels: copper, iron, gold, faster deep workings, then diamonds with Sunstone and Nightstone. Place a ready-made mine to get its deep shaft and staircase.\n\nThe Granary accepts farm produce and seeds with one growing stack per item kind and no fixed stack limit. Put it all in reports items it cannot accept. The Storage Controller combines storehouse access; place a Storage Interface directly on top of it for a directory of the individual stores and their contents.\n\n## Building reference\n\nGenerated from current building definitions by \`node scripts/update-wiki.mjs\`. Level numbers here start at 1. The in-game panel gives the remaining geometry and material requirements for your actual building.\n\n${STRUCTURES.map(s=>`### ${s.name}\n\n${s.blurb}\n\n- Available from Age ${s.age}; claim region ${s.minSize}–${s.maxSize} blocks on a side.\n- Claim fee: ${goods(s.cost)}.\n${s.station?`- Crafting station: ${station(s.station)}.\n`:''}${s.grantsCapacity?`- Adds housing capacity: ${s.grantsCapacity}.\n`:''}\n`+ (s.tiers?.length ? table(['Level','Name','Average output / game day','Storage slots','Level fee'],s.tiers.map((t,i)=>[i+1,t.name,s.granary?'Harvest storage':s.fromCrops?`Planted crops; ×${yieldAt(s,i)} yield`:s.fromAnimals?`Animals in the pen; ×${yieldAt(s,i)} yield`:Object.entries(producesAt(s,i)).map(([id,n])=>`${Number((n*86400/(intervalAt(s,i)||1)*PRODUCTION_PACE).toFixed(2))} ${itemName(id)}`).join(', ')||'—',s.granary?'One per accepted kind; unlimited count':holdsAt(s,i)||'—',goods(t.cost)])) : (s.granary?'Harvest storage.':s.id==='military'?'Train guards in the building panel.':s.station?'Craft recipes here.': 'See the building panel for its purpose and claim requirements.'))).join('\n\n')}\n`);
section('quests-and-secrets.md','## The Collection Book',`## The Collection Book\n\nThe Book tab records every eligible item you have held in this world. Rings, upgraded pieces and the crown are excluded. The current registry contains **${BOOK.length} items** across five groups. Tap an entry in the game for its source and trader.\n\n${table(['Collected','Reward'],MILESTONES.map(m=>[`${m.at*100}%`,`${m.coins} coins${m.item?' and '+itemName(m.item):''}`]))}\n\n${BOOK_GROUPS.map(g=>`### ${g.name} (${bookGroup(g.id).length})\n\n${bookGroup(g.id).map(i=>i.name).join(', ')}.`).join('\n\n')}\n\nThe Collector's Crown is worn on the head, gives 5 armour and never wears out.\n`);
{
  const file='quests-and-secrets.md';
  const before=readFileSync(new URL('../docs/wiki/'+file,import.meta.url),'utf8').replaceAll('\r\n','\n');
  const start=before.indexOf('## Secrets'),end=before.indexOf('## Daily challenges',start);
  save(file,before.slice(0,start)+'## Secrets\n\nHidden achievements appear as hints until earned. None blocks an age.\n\n'+table(['Secret','Hint','What it takes','XP'],SECRETS.map(s=>[s.name,s.hint,s.description,s.xpReward]))+'\n\n'+before.slice(end));
}
{
  const file='mechanics.md',open='<!-- food:start -->',close='<!-- food:end -->';
  const before=readFileSync(new URL('../docs/wiki/'+file,import.meta.url),'utf8').replaceAll('\r\n','\n');
  const rows=new Map();
  for (const i of ITEMS.filter(i=>i.kind==='food'&&i.feeds&&!i.jarOf)) rows.set(i.feeds,[...(rows.get(i.feeds)??[]),i.name]);
  save(file,before.slice(0,before.indexOf(open)+open.length)+'\n'+table(['Food','Feeds'],[...rows].sort((a,b)=>b[0]-a[0]).map(([n,names])=>[names.join(', '),n]))+'\n'+before.slice(before.indexOf(close)));
}
if(stale) process.exitCode=1;
else console.log(check?'Wiki registry tables are current.':'Updated wiki registry tables.');
