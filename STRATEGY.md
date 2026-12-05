# Strategy

The bot trades ETH, SOL and RAY against BTC on 15-minute candles, starting from
1 BTC. It tracks its own ledger exactly like the grader's engine does: BTC
balance, positions, pending orders and filled trades, all in integer pBTC, so
every sizing decision uses the true total holdings.

## Signal

For each asset the bot keeps two exponential moving averages of the log close
price: a fast EMA over 32 candles (8 hours) and a slow EMA over 128 candles
(32 hours).

- **Buy** 33% of total holdings when the fast EMA sits more than 0.002 above
  the slow EMA, and the window is past step 96 (24 hours in, so the slow EMA
  has settled). The 0.002 gap keeps the bot out on marginal crosses, which is
  where most whipsaw losses come from.
- **Sell** the whole position when the fast EMA falls back below the slow EMA.
  There is no gap on the exit: the bot leaves at the first sign the trend has
  turned, because the score multiplies the final BTC by one minus the worst
  drawdown, so giving back an open gain hurts twice.
- **No position sizing beyond 33%.** One asset can never be more than about a
  third of holdings at entry, so a single bad leg cannot sink the run, and the
  three assets can be held together.

## Why this shape

The score is final BTC times one minus the worst drawdown, so the bot must
protect the peak as much as it chases gains. Short, fast systems trade too
often: each round trip costs 0.6% in fees and every exit-re-entry churns the
drawdown. A slow crossover system trades only a handful of times per window,
rides multi-day trends, and exits late but gently. It was checked on the
practice window and on two synthetic stress windows built from it (time
reversed and returns sign-flipped, i.e. a falling market): the worst score
across the three was 0.9985 BTC and the average 1.0149 BTC, against 1.0552 /
0.8199 / 1.0254 for buy-and-hold and 0.9977 / 0.9136 / 0.9012 for a faster
12/32 crossover. The slow system wins on the worst case, which is what the
multiplicative drawdown penalty rewards.

## Fallback trade

A bot with no filled trade cannot take a prize, even if it keeps its 1 BTC.
If no trade has filled by step 145, the bot buys 20% of the asset with the
strongest fast-minus-slow spread recorded at step 144, then manages that
position with the normal exit rule. In a flat or falling window this costs
roughly one fee; in a window where the main signal never fires it is what
keeps the entry eligible.

## Execution details

- Every order fills at the next candle's open with a 0.3% fee, one step after
  the decision, so the bot's internal ledger applies each pending order when
  that asset's next line arrives, and discards it if the asset skips a candle.
- Decisions are pure functions of the candles seen so far. No randomness, no
  clock, no network, no floating-point money: prices and balances are
  BigInts, and the EMAs are the only floats, used for the signal alone.
- The bot answers each line with exactly one JSON decision and exits when
  stdin closes.
