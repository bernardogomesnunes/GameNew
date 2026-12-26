export const INTRO = [
  { art: 'sky', text: 'Above the clouds hangs the Sky Kingdom: white halls, gold roofs, and fireflies that light it all night long. Its people follow the sky god, who has no name. You were born there.' },
  { art: 'army', text: 'Below it, the Stone Kingdom gathered. Its Stone army came to the anchor towers and laid hands on the great chains that hold the island in the sky.' },
  { art: 'fall', text: 'In the fighting at the edge, you fell — through the fireflies, through the clouds, down and down.' },
  { art: 'arrival', text: 'You woke far from anywhere, with thirty-two blocks of land, an axe and a bucket. Build. Grow. And at your Temple\'s height, choose which god you\'ll follow.' },
];

export const ENDINGS = {
  white: [
    { art: 'walls', text: 'Ten times the Stone Kingdom came for you, and ten times it went home with nothing. The Warlord is beaten; the Stone army is broken.' },
    { art: 'blessing', text: 'Your walls stand and your people sleep easy. Above your land at night the sky god\'s fireflies drift — his blessing on the home you held.' },
    { art: 'dawn', text: 'You fell with nothing, and you built a kingdom of your own on the ground. It is yours. High above, somebody has been watching.' },
  ],
  // LAUNCH-31: the war ended by peace.
  peace: [
    { art: 'freed', text: 'You opened the gate of a Stone fort and let its captives run. Behind them, the Stone Kingdom learned that its walls could fail.' },
    { art: 'treaty', text: 'Then you walked into the Stone King\'s hall with gold in your hands, and he took it. No more rounds. No more rams at your gate.' },
    { art: 'dawn', text: 'His army went home. You never beat it, and you never had to. You built a kingdom on the ground, and it is yours.' },
  ],
  // LAUNCH-29: what you told the Sky King when he came down.
  returned: [
    { art: 'descent', text: 'The Sky King came down out of the clouds with two guards and no army. He said what no king up there had ever said: I was wrong.' },
    { art: 'sky', text: 'You took your place again. The gates of the island stand open to you, and the ground under its white halls is yours to build on.' },
    { art: 'arrival', text: 'But you did not leave the land that caught you. You are the first who ever belonged to both.' },
  ],
  stayed: [
    { art: 'descent', text: 'The Sky King came down out of the clouds with two guards and no army. He said what no king up there had ever said: I was wrong.' },
    { art: 'blessing', text: 'You thanked him, and you stayed. He looked at your lit windows for a long time, and left lanterns from the island by your gate.' },
    { art: 'dawn', text: 'Since then, when somebody falls, somebody comes down to look for them. That was your doing.' },
  ],
  dark: [
    { art: 'throne', text: 'The Sky King is fallen. In the white throne room you were born beneath, his crown lies on the steps.' },
    { art: 'dominion', text: 'The island you fell from hangs over land that answers to you now. Black banners fly from its halls; your warriors hold its chains.' },
    { art: 'lord', text: 'The Stone King has named you Lord of the Sky. The stone god has what he wanted — and so, for now, do you.' },
  ],
  yielded: [
    { art: 'sinking', text: 'One by one you cut its four great chains, and the Sky Kingdom began to sink — lower every day, its waterfalls running dry.' },
    { art: 'throne', text: 'Before it could fall, the Sky King came down from his throne and gave up the island. Not a blow was struck at him.' },
    { art: 'lord', text: 'The Stone King has named you Lord of the Sky. The stone god has what he wanted — and so, for now, do you.' },
  ],
};

// Which ending a world has earned lives with the lore book, which tells it too.
export { endingFor } from '../config/lore.js';


