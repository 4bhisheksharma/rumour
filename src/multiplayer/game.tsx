import { Steps } from '../kit/Help.tsx'
import { Scene } from '../Scene.tsx'
import * as sound from '../sound.ts'
import type { Versus } from './rooms/game.ts'
import { Telling } from './Telling.tsx'

export const game: Versus = {
  id: 'rumour',
  name: 'Rumour',
  title: 'Gossip against truth',
  says: 'One of you spreads a rumour, and the other one stops it. Then you swap.',
  roles: [
    { name: 'Truth', says: 'Tell people before they hear it.', you: 'You tell the truth' },
    { name: 'Gossip', says: 'Choose who hears it next.', you: 'You spread the rumour' },
  ],
  how: (
    <Steps
      steps={[
        ['Truth', 'Tells one person what really happened. They won’t believe the rumour.'],
        ['Gossip', 'Picks two people to hear the rumour next. They must be friends with somebody who believes it.'],
        ['Swap', 'When the rumour is stuck, you swap sides and play again.'],
        ['Win', 'Whoever’s rumour reached more people wins. Each turn is 30 seconds.'],
        ['Marked 2', 'Waits until two friends believe it.'],
        ['Megaphone', 'Passes the truth on to all their friends.'],
      ]}
    />
  ),
  ending({ how, won }, _, me, other) {
    if (how === 'gone') return { title: 'Stopped halfway', text: `${other} lost the connection, so nobody won.` }
    const [a, b] = how.split(' ').map(Number)
    const [mine, theirs] = me === 'a' ? [a, b] : [b, a]
    const text = `Your rumour reached ${mine} people, and ${other}’s reached ${theirs}.`
    if (won === 'draw') return { title: 'Nothing between you', text }
    return { title: won === me ? 'You won' : `${other} won`, text }
  },
  Play: Telling,
  backdrop: <Scene place="street" />,
  press: sound.press,
  start: sound.startMusic,
}
