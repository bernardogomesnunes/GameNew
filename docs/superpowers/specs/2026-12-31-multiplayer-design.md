# Multiplayer worlds (MP-1 to MP-5)

Parked on 31 December until the game is finished. Not approved yet.

Up to 4 friends build one town, and any of them can open it without the others.

Owner, 31 December: "Multiplayer can be creating a multiplayer world that allows to add friends to it." On friends playing without the person who made the world: "Yes friends should be able to do that."

This replaces LAUNCH-41 (a room code) and LAUNCH-42 (guests share the world). Points marked (call) were chosen here and are open to change.

## What the player sees

```
New world                          Our Town            Multiplayer
  Duilt        The game            Maria is playing now
  Multiplayer  With friends  <-    [ Join ]
  Battle       Rivals
  Creative     Free build          Friends  2 of 3
                                     Maria            playing
                                     Joao_99          invited
                                   [ Add friend ]
```

1. "Multiplayer" is a fourth kind of world. It needs an account, and it plays by the rules of a Duilt world: 12 ages, goals, war.
2. "Add friend" takes a player name, typed in full. The friend sees the invitation on the Worlds screen and accepts or declines it.
3. An accepted world stands in the friend's own list. It says who is playing now. The button says Join, or Open when nobody is in.
4. Inside, friends are figures with their name overhead and what they hold in their hand. They are on the map too.

## Who has what

| Your own | Shared by all |
|---|---|
| Bag, armour, health, hunger | Land, blocks, buildings, crops |
| Skills, potions, runes, XP | Chests and storehouses |
| Where you stand, where you wake | Villagers, animals in pens, soldiers |
| | Age, goals, quests, war, the god, time of day |

- A friend who joins starts with what a new player starts with (call).
- Everybody may build, break, open chests and evolve buildings. Only the person who made the world may add or remove friends, rename it or delete it (call).
- Friends cannot hurt each other (call).
- A menu does not stop the world while two or more are in. Alone, it stops as today (call).
- The night passes when everyone playing is in bed (call).
- Attackers keep their number and get 40% more health for each extra player, so a phone draws no more of them than today (call).
- The floors under the library and the god's cube are entered alone at first. The result counts for the town, the runes for you (call).
- There is no chat. Players can be children, and chat needs filtering and reporting (call).
- Deleting the world, or the account that made it, removes it for everyone. The question before it says so (call).

## Approaches

| Way | Trade | Choice |
|---|---|---|
| The maker's device always runs the world | Least work, but nobody plays without them | dropped, the owner wants friends to |
| The first one in runs it and hands it over when leaving | Works without the maker. While nobody is in, buildings earn what a Duilt world earns today while it is closed | picked |
| A server runs every world all the time | The town works day and night. Needs the whole game on a server and a monthly bill | dropped |

How the devices reach each other:

| Way | Trade | Choice |
|---|---|---|
| Browser to browser, with a relay for the 15 to 25% that cannot connect | Shows each player the internet address of the others. Needs a meeting place and a relay besides | dropped |
| A small room service in the middle | Everything goes through it, on every network. No addresses shown | picked |

The room service is one small program at Cloudflare (a Worker with one Durable Object for each open world). It passes messages on and keeps nothing. At 10 messages a second from each of 4 players, one hour costs about 7,200 of the 100,000 free requests a day. That is about 14 hours of four-person play a day in all worlds together. Beyond it the service needs Cloudflare's paid plan.

## How it works

- **One runner.** The device that runs the world does what a single-player game does today: villagers, crops, war, clock, saving. The others show what it sends.
- **Coming in.** A friend loads the world from the account's last save, then gets every change since from the runner. The runner saves first when its last save is older than a minute.
- **Changing something.** Blocks go to the runner, which checks, applies and sends them to all. For a building or a chest the runner lends it out: it marks it as in use, the friend's game does what it does today, and the changed part comes back. A thing in use shows the name of who has it. A loan ends by itself after 10 seconds without a sign of life.
- **What moves.** People, animals and arrows go out 10 times a second, only those within 64 blocks of a player. Wild animals near somebody over 100 blocks from the runner are run by that player's own device.
- **Handing over.** Everybody has the whole town in memory. When the runner leaves, hides the tab or is silent for 6 seconds, the one longest in the room takes over. Each takeover raises a number in the database, and a save with an older number is refused. Two devices can never both save.
- **Your own things** are saved in a row of your own every 10 seconds of change, so a lost connection costs at most 10 seconds.
- **Versions.** All must run the same version of the game. Whoever is behind is asked to load it again.

## Database (migration 0014, needs the owner's yes)

- `world_members`: world, player, invited / accepted, who invited, when. At most 3 friends a world.
- `world_member_state`: one row a member with their own things, readable and writable by that member. The runner reads none of it.
- `worlds` and `world_chunks` get one more read rule: members who accepted. The rules in place stay.
- The three save functions accept a member who holds the lock and the newest takeover number.
- `invite_to_world(name)` answers the same whether or not the name exists, and allows 10 open invitations a player.
- `delete_my_account_data` also removes memberships.
- Nothing changes for worlds that are not multiplayer.

The room service checks a player's sign-in and asks the database, with that player's own token, whether they are a member. It holds no database password.

## Parts, one pull request each

| Part | What you can do after it |
|---|---|
| MP-1 | Make a multiplayer world, add friends, and play it in turns. One person is in at a time |
| MP-2 | Be in together: see each other, build, dig, your own bag and health |
| MP-3 | Share the town: buildings, chests, villagers, crafting, ages and goals |
| MP-4 | Fight together: raids, war rounds, animals, bed, sieges |
| MP-5 | Hand over without a break, weak connections, four phones for an hour, the privacy page |

The new kind stays hidden from players until MP-3 is done. Until then only accounts named in the settings see it.

## What must not happen

- A world that is not multiplayer changes in any way, or loads slower. The multiplayer files load only when such a world opens.
- An item is doubled or lost by a handover, a lost connection or two people at one chest.
- Somebody who was removed can still read the world.
- A phone that runs a world for four draws under 30 frames a second. If it does, the strongest device takes over.

## How it is checked

- Tests with 4 games in one process and a room that loses, delays and doubles messages. After each run all four must hold the same town, and the count of every item must add up.
- Two real browsers against a local room service, in both phone shapes.
- The database rules on a test branch: stranger, invited, accepted, removed.
- The owner and a friend on two iPhones, one of them on mobile data.

## What the owner needs to do

1. Open a free Cloudflare account, before MP-2.
2. Say yes to migration 0014, before MP-1 goes live.

## Left for later

Turning a Duilt world into a multiplayer one, more than 4 players, chat, going down the floors together, Battle between friends. The old "Invite a friend to Battle" button stays as it is.
