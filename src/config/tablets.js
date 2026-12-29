/**
 * The tablets (UNDER-3). Asked for directly: "Tablets are a new thing that
 * should be found with messages from the past ... this one is how the user
 * knows that in the future and in the past theres stuff to do. Its from a time
 * traveler that leaves that message."
 *
 * Whoever built the library left them: one in its middle, the rest one to a
 * gallery round it (world/tablets.js says where). What each says is kept in
 * the Lore tab once you have read it.
 *
 *   id     what is saved once it is read
 *   title  its first line
 *   text   what is cut into it
 *   note   what it is good for, in the game's own words
 */
export const TABLETS = [
  { id: 'traveller', title: 'From a traveller',
    text: 'I have stood on this spot three times. The first time there were ferns as tall as a tower, and beasts taller than the ferns. The last time there was a city overhead, all glass, and its lamps never went out. Both are still there, and both have room for you. Build long enough and you will learn to make the machine I came in. Go back. Go on. Then come home. I left the lamps lit.',
    note: 'A Time Machine can be made at an Engineering Centre from Age 11. It goes to the Past and to the Future.' },
  { id: 'before', title: 'Before the two kingdoms',
    text: 'Nobody lived in the sky then, and nobody lived behind walls. The dragons had the land, so we took what was under it. We thought the roof would be enough.',
    note: 'Dragons still nest far out, past the cities.' },
  { id: 'purple', title: 'What we ate',
    text: 'Oil ran out before the winter did. So we grew the purple fruit. Eat one and the dark steps back, for as long as it takes to read two pages. The last of the seed is behind the books.',
    note: 'Old Seeds grow into a Zing bush in a pot. A Zing lets you see in the dark for 2 minutes.' },
  { id: 'red_book', title: 'For whoever dusts the shelves',
    text: 'One book in the east wall is red, and it is a handle. Pull it. The children have found it twice already.',
    note: 'The library\'s east shelves sink into the floor.' },
  { id: 'two_stones', title: 'The two stones',
    text: 'Two stones shine by themselves. One is warm in the hand, and one is cold. They grow by the lowest floors, where nobody sweeps. Take them to a forge and you will have to choose. We chose, and half of us never spoke to the other half again.',
    note: 'Sunstone and Nightstone lie low in these caves. A ring needs 3 of one of them.' },
  { id: 'hill', title: 'The night the hill left',
    text: 'There was a hill above us. One night it tore loose and went up with the people still on it. We heard the chains being let out for a week.',
    note: 'The Sky Kingdom hangs on four chains, about 5,000 blocks away.' },
  { id: 'small', title: 'The small people',
    text: 'They came in through the east rock, hats first. They asked for a wall to live in, and laughed when we offered them rooms. They have paid their rent in bricks every year since.',
    note: 'Somebody else lives down here.' },
  { id: 'lamps', title: 'A count of the lamps',
    text: 'Forty when we opened the hall. Thirty when the lake rose. Nine tonight. Whoever reads this, please light one.',
    note: 'A torch in the hand lights more of the dark than you do alone.' },
  { id: 'leaving', title: 'The last page',
    text: 'We are going up. The stair is broken in more places than we can mend, and nobody is left who remembers how. The books stay. If the sky is where we left it, we will send word.',
    note: 'The broken stair climbs from the library to a small room over the cave\'s roof.' },
  { id: 'walk', title: 'Pinned over the miners\' table',
    text: 'Last shift. The seam is good but the quiet is not. We have left the book in the chest, since nobody will come back in here to steal it. Follow the lamps over the black water. The town is at the end of them, in the wall. Mind your heads.',
    note: 'A goblin town is cut into the wall of the cave under your land. A lamplit walk goes to it from the library\'s island.' },
  { id: 'door', title: 'Notice, by order of the book',
    text: 'The round door is not a gate, a gong, or a table. It is not to be rolled for fun. There is one key and I am wearing it. If you want it, bring me something I have lost.',
    note: 'The keeper of the book gives a key for the lost ledger and five Zing. The vault lies past the last closed border: you can walk there from Age 10.' },
  { id: 'digger', title: 'About the machine',
    text: 'It eats rock and it does not get bored. That is why it is in here. We let it run one night, and in the morning there was a tunnel to somebody\'s kitchen. It stops for walls now. Point it at nothing you like.',
    note: 'A Mining Drill digs a tunnel by itself and keeps what it digs. It stops at anything somebody built.' },
];

export const TABLETS_BY_ID = new Map(TABLETS.map((t) => [t.id, t]));
