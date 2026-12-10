// Tutorial levels. A level with "tutorial": "<id>" plays the steps below one by one; a step does not move on
// until the player has done what it asks. A peg's "step" in the level file says at which step it appears.
// Pure (no Phaser), so the tests run the same logic as the game.
//
// A step is done when every bucket shown so far is broken (checked when a shot ends), except:
//   pick          the player has to pick this colour ID. Shooting waits until they do.
//   pick+freezeAt the ball stops this many seconds into the flight and waits for that colour, then flies on.
//   free          the player may pick any colour, before or during the flight.
//   startColor    the ball gets this colour when the step starts (the first step: when the shot starts).
//   firstColor    the ball's colour when the level opens; the player can still change it (unlike startColor).
//   ring: false   no pulsing ring round the step's buckets.
//   walls         every wall of the level turns into this type ('normal' or 'bouncy') when the step starts.
// Outside those the colour cannot be picked, so a step cannot be played with the wrong colour.
// A text is one string, or [computer, phone] where the controls differ.
export const LESSONS = {
  basics: [
    { text: ['HOLD THE MOUSE · AIM · LET GO', 'HOLD YOUR FINGER · AIM · LET GO'] },
    { text: ['RIGHT-CLICK TO TURN BLUE', 'TAP BLUE'], pick: 2 },
    { text: 'OTHER COLORS PULL YOU' },
    { text: 'YOUR COLOR PUSHES: SHOOT HARD' },
    { text: 'RINGED BUCKETS REPAINT YOU' },
    { text: 'HITTING A BUCKET PAUSES GRAVITY', startColor: 2 },
  ],
  walls: [
    { text: 'WOODEN WALLS SOFTEN THE BOUNCE', firstColor: 2, ring: false, free: true },
    { text: 'PINK WALLS ARE BOUNCY: TRY THEM', walls: 'bouncy', ring: false, free: true },
  ],
  midflight: [
    { text: 'SHOOT', frozenText: ['RIGHT-CLICK TO TURN BLUE!', 'TAP BLUE!'], pick: 2, startColor: 1, freezeAt: 0.45 },
    { text: ['RIGHT-CLICK ANY TIME WHILE IT FLIES', 'TAP A COLOR ANY TIME WHILE IT FLIES'], free: true },
  ],
};

const NEAR = 130; // px: a ball this close to the step's bucket freezes early, before it can reach it

const stepOf = peg => peg.step || 1;

// the line a step shows: touch = a phone or tablet; frozen = the ball is waiting
export function promptText(step, frozen, touch) {
  const text = frozen ? step.frozenText : step.text;
  return Array.isArray(text) ? text[touch ? 1 : 0] : text;
}

export class Lesson {
  constructor(id) {
    this.steps = LESSONS[id];
    this.n = 1;
    this.switched = false;
  }

  get current() { return this.steps[this.n - 1]; }

  // is this peg on the board at the current step? (the last step shows everything, so a level can always be won)
  shows(peg) { return stepOf(peg) <= this.n || this.n === this.steps.length; }

  canShoot() { const s = this.current; return !s.pick || !!s.freezeAt; }

  // when: 'aim' (before the shot), 'fly', or 'frozen' (the ball is waiting)
  canPick(color, when) {
    const s = this.current;
    if (s.free) return true;
    if (color !== s.pick) return false;
    return when === (s.freezeAt ? 'frozen' : 'aim');
  }

  // call when a shot starts; returns the colour the ball must have, or null for the player's own
  startShot() {
    this.switched = false;
    return this.current.startColor ?? null;
  }

  shouldFreeze(flown, ball, pegs) {
    const s = this.current;
    if (!s.freezeAt || this.switched) return false;
    return flown >= s.freezeAt
      || pegs.some(p => !p.gone && stepOf(p) === this.n && Math.hypot(p.x - ball.x, p.y - ball.y) < NEAR);
  }

  // the player picked an allowed colour; true when that finished the step
  picked(color) {
    const s = this.current;
    if (color !== s.pick) return false;
    if (s.freezeAt) { this.switched = true; return false; }
    return this.advance();
  }

  // nothing left to hit: the shot can end at once, without waiting for the ball to fall
  boardClear(pegs) { return pegs.every(p => p.gone); }

  // a shot is over; true when that finished the step
  shotEnded(pegs) {
    if (!this.canShoot()) return false;
    if (pegs.some(p => !p.gone && this.shows(p))) return false;
    return this.advance();
  }

  advance() {
    if (this.n >= this.steps.length) return false;
    this.n++;
    return true;
  }
}
