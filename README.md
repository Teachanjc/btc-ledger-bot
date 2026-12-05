[![BTC Ledger bounty](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![Rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Teachanjc/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![Reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Teachanjc/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

# BTC Ledger bot

Entry for [BTC Ledger: Trade 14 Assets, Keep the Most BTC](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) — a slow EMA-crossover trend bot trading ETH, SOL and RAY against BTC on 15-minute candles.

## How it decides

See [STRATEGY.md](STRATEGY.md). In short: per asset, a 32-candle fast EMA against a 128-candle slow EMA on the log close. Buy 33% of total holdings when the fast EMA is more than 0.002 above the slow EMA (after step 96); sell everything when the fast EMA falls back below the slow EMA. If no trade has filled by step 145, it buys 20% of the strongest-trend asset so the entry stays prize-eligible.

## Run

```sh
node main.ts
```

Reads one candle JSON per line on stdin, writes one decision JSON per line on stdout. Node 22 or later, no dependencies, no network.

## Local grading

Practice window (2026-12-01T00:15Z – 2026-12-04T00:00Z), via the kit's `grade-local`:

- Final BTC: **1.0589**
- Score (final BTC × (1 − worst drawdown)): **1.0381**
- Worst drawdown: **1.96%** (19,612 ppm)
- Trades: **5**

Two synthetic stress windows built from the practice data (time-reversed and returns sign-flipped, i.e. falling markets) scored 0.9985 and 1.0080, worst case 0.9985.
