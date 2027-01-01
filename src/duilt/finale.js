/**
 * PLAY-40: what the last page of the game says. It repeated the end of the
 * war, won two Ages before, and said there was nothing further to unlock
 * (found playing the whole game, 1 January).
 *
 * Pure: reads the settlement, returns { lines, left } with `left` the things
 * still to do as [name, where you are with it].
 */
export function finale(d, { floors = false } = {}) {
  const stone = d.otherGod === 'dark', lines = [];
  lines.push(d.cube?.beaten
    ? (stone ? 'The stone god fell in his own cube, in front of his own altar.' : 'The sky god fell in his own cube, in front of his own altar.')
    : (stone ? 'You carried off the stone god\'s stash under his eyes.' : 'You carried off the sky god\'s stash under his eyes.'));
  if (d.time?.hatched) lines.push('A dinosaur lives at your home, hatched from an egg you brought out of the Past.');
  const days = Math.max(1, Math.ceil(d.days ?? 0));
  lines.push(`You fell with nothing. It took you ${days} game days to get here.`);
  const left = [];
  if (!d.cube?.beaten) left.push([stone ? 'The stone god, in his cube' : 'The sky god, in his cube', 'Not beaten']);
  if (floors) left.push(['Floors under the old library', d.depths?.cleared ? `${d.depths.cleared} cleared` : 'None cleared']);
  if (d.time && !d.time.futureVisited) left.push(['The Future, with the time machine', 'Not seen']);
  const book = d.collection?.progress() ?? 1;
  if (book < 1) left.push(['Collection book', `${Math.floor(book * 100)}%`]);
  if (d.war?.stage === 'won' && !d.war.settled) left.push(['War horn, highest round beaten', String(d.war.best || 10)]);
  return { lines, left };
}
