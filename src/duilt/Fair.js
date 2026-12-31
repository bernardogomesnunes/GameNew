import { FAIR_CUP, FAIR_GAMES, FAIR_PRIZES, FAIR_TICKETS, ROUND_TICKETS, TICKET_SECONDS, fairGame, isFairDay, ticketsFor } from '../config/fair.js';

/**
 * AGE-6: what the fair remembers, one for the whole world whatever number of
 * Fairgrounds stand in it: the tickets the stall has left, your best round of
 * each game, and whether you have won the cup.
 */
export class Fair {
  constructor() { this.left = FAIR_TICKETS; this.t = 0; this.best = {}; this.cup = false; }

  tick(dt) {
    if (this.left >= FAIR_TICKETS) { this.t = 0; return; }
    this.t += Math.max(0, dt);
    while (this.t >= TICKET_SECONDS && this.left < FAIR_TICKETS) { this.t -= TICKET_SECONDS; this.left++; }
  }
  /** Seconds until the stall has another ticket, 0 while it is full. */
  get next() { return this.left >= FAIR_TICKETS ? 0 : Math.ceil(TICKET_SECONDS - this.t); }

  /**
   * A round of game `id` ended with `score`. `give(id, n)` puts things in your
   * bag and says whether they fitted. Returns { ok, tickets, best, cup, short }:
   * `best` true for a new best, `short` when the stall ran out.
   */
  round(id, score, give) {
    const g = fairGame(id);
    if (!g) return { ok: false, reason: 'That game is not played here.' };
    const n = Math.max(0, Math.round(Number(score) || 0)), won = Math.min(ROUND_TICKETS, ticketsFor(id, n)), tickets = Math.min(won, this.left);
    if (tickets && !give('fair_ticket', tickets)) return { ok: false, reason: 'No room for tickets in your bag.' };
    this.left -= tickets;
    const best = n > (this.best[id] ?? 0);
    if (best) this.best[id] = n;
    const cup = !this.cup && FAIR_GAMES.every((x) => ticketsFor(x.id, this.best[x.id] ?? 0) >= ROUND_TICKETS) && give(FAIR_CUP, 1);
    if (cup) this.cup = true;
    return { ok: true, score: n, tickets, won, best, cup, short: tickets < won };
  }

  /** What the stall says about each prize today: [{ id, n, price, day, open }]. */
  stall(day) { return FAIR_PRIZES.map((p) => ({ ...p, open: !p.day || isFairDay(day) })); }

  /** Tickets for a prize. `bag` is the Inventory. */
  buy(id, day, bag) {
    const p = FAIR_PRIZES.find((x) => x.id === id);
    if (!p) return { ok: false, reason: 'The stall has none.' };
    if (p.day && !isFairDay(day)) return { ok: false, reason: 'Only on a fair day.' };
    if (!bag.endless && bag.countOf('fair_ticket') < p.price) return { ok: false, reason: 'Not enough tickets.' };
    const was = bag.slots.map((s) => s && { ...s });
    if (!bag.endless) bag.remove('fair_ticket', p.price);
    if (bag.add(p.id, p.n) > 0) { bag.slots = was; bag.changed(); return { ok: false, reason: 'Your bag is full.' }; }
    return { ok: true, prize: p };
  }

  /** `at` is the clock's time, so the stall fills up while you are away too. */
  toJSON() { return { left: this.left, t: Math.round(this.t), at: Date.now(), best: { ...this.best }, ...(this.cup ? { cup: true } : {}) }; }
  loadJSON(d) {
    const whole = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
    this.left = d ? whole(d.left ?? FAIR_TICKETS, FAIR_TICKETS) : FAIR_TICKETS;
    this.t = whole(d?.t, TICKET_SECONDS);
    this.best = Object.fromEntries(FAIR_GAMES.filter((g) => d?.best?.[g.id] > 0).map((g) => [g.id, whole(d.best[g.id], 999)]));
    this.cup = !!d?.cup;
    if (d?.at > 0) this.tick(Math.min(86400, Math.max(0, (Date.now() - d.at) / 1000)));
  }
}
