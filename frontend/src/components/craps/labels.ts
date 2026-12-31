import { HARD, HARD_ODDS, ONE_ROLL, PLACE_ODDS, POINTS, type CrapsBet } from '@/lib/craps/bets';

/** What each spot is called and what it pays, for the table and for screen readers. */
export const LABELS = {
  pass: { name: 'Pass Line', pays: '1 to 1' },
  dontPass: { name: 'Don’t Pass', pays: '1 to 1 · 12 is a push' },
  passOdds: { name: 'Odds', pays: 'True odds' },
  dontOdds: { name: 'Lay odds', pays: 'True odds' },
  come: { name: 'Come', pays: '1 to 1' },
  dontCome: { name: 'Don’t Come', pays: '1 to 1' },
  field: { name: 'Field', pays: '1 to 1 · 2 pays double · 12 triple' },
  any7: { name: 'Any 7', pays: `${ONE_ROLL.any7.pays} to 1` },
  anyCraps: { name: 'Craps', pays: `${ONE_ROLL.anyCraps.pays} to 1` },
  two: { name: 'Two', pays: `${ONE_ROLL.two.pays} to 1` },
  three: { name: 'Three', pays: `${ONE_ROLL.three.pays} to 1` },
  eleven: { name: 'Eleven', pays: `${ONE_ROLL.eleven.pays} to 1` },
  twelve: { name: 'Twelve', pays: `${ONE_ROLL.twelve.pays} to 1` },
  ...Object.fromEntries(
    POINTS.flatMap((n) => [
      [`place${n}`, { name: `Place ${n}`, pays: PLACE_ODDS[n].join(' to ') }],
      [`come${n}`, { name: `Come on ${n}`, pays: '1 to 1' }],
      [`dont${n}`, { name: `Don’t Come on ${n}`, pays: '1 to 1' }],
    ]),
  ),
  ...Object.fromEntries(HARD.map((n) => [`hard${n}`, { name: `Hard ${n}`, pays: `${HARD_ODDS[n]} to 1` }])),
} as Record<CrapsBet, { name: string; pays: string }>;
