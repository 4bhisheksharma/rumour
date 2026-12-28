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
    <>
      <p>You take turns. Truth tells one person what really happened, and that person won’t believe the rumour or pass it on.</p>
      <p>Then Gossip picks two people to hear the rumour next. They have to be friends with somebody who already believes it.</p>
      <ul>
        <li>Anyone marked 2 waits until two friends believe it.</li>
        <li>Anyone with a megaphone passes the truth on to all their friends.</li>
      </ul>
      <p>When the rumour has nowhere left to go, you swap and play again with the same friends. Whoever’s rumour reached more people wins. You have 30 seconds for each turn.</p>
    </>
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
