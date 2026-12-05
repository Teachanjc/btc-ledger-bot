import * as fs from "node:fs";
import * as readline from "node:readline";

const PBTC = 1000000000000n;
const QTY = 1000000000000n;
const FAST = 32;
const SLOW = 128;
const GAP = 0.002;
const GATE = 96;
const BUY_PCT = 33;
const FALLBACK_PCT = 20;
const RECORD_STEP = 144;
const FALLBACK_STEP = 145;

const afterFee = (x: bigint): bigint => (x * 9970n) / 10000n;

interface AssetState {
  ef: number;
  es: number;
  seeded: boolean;
  qty: bigint;
  latest: bigint;
  pendingBuy: bigint;
  pendingBuyStep: number;
  pendingSell: bigint;
  pendingSellStep: number;
  spread: number;
}

const states = new Map<string, AssetState>();

function stateFor(asset: string): AssetState {
  let st = states.get(asset);
  if (st === undefined) {
    st = {
      ef: 0,
      es: 0,
      seeded: false,
      qty: 0n,
      latest: 0n,
      pendingBuy: 0n,
      pendingBuyStep: -1,
      pendingSell: 0n,
      pendingSellStep: -1,
      spread: 0,
    };
    states.set(asset, st);
  }
  return st;
}

let btc = PBTC;
let filledTrades = 0;
let step = -1;
let lastT = -1;
let bestAsset = "";
let bestSpread = -Infinity;

function equity(): bigint {
  let e = btc;
  for (const st of states.values()) {
    if (st.qty > 0n && st.latest > 0n) {
      e += (st.qty * st.latest) / QTY;
    }
  }
  return e;
}

function waitingBuys(): bigint {
  let w = 0n;
  for (const st of states.values()) {
    w += st.pendingBuy;
  }
  return w;
}

function decide(line: string): string {
  let msg: {
    asset: string;
    t: number;
    open: string;
    high: string;
    low: string;
    close: string;
    volume: string;
  };
  try {
    msg = JSON.parse(line);
  } catch {
    return '{"action":"hold"}';
  }
  if (typeof msg.asset !== "string" || typeof msg.t !== "number") {
    return '{"action":"hold"}';
  }
  let open: bigint;
  let close: bigint;
  try {
    open = BigInt(msg.open);
    close = BigInt(msg.close);
  } catch {
    return '{"action":"hold"}';
  }
  if (open <= 0n || close <= 0n) {
    return '{"action":"hold"}';
  }
  if (msg.t !== lastT) {
    step += 1;
    lastT = msg.t;
  }
  const st = stateFor(msg.asset);
  if (st.pendingBuy > 0n) {
    if (step === st.pendingBuyStep + 1) {
      const q = (afterFee(st.pendingBuy) * QTY) / open;
      if (q > 0n) {
        btc -= st.pendingBuy;
        st.qty += q;
        filledTrades += 1;
      }
    }
    st.pendingBuy = 0n;
    st.pendingBuyStep = -1;
  }
  if (st.pendingSell > 0n) {
    if (step === st.pendingSellStep + 1) {
      const gross = (st.pendingSell * open) / QTY;
      btc += afterFee(gross);
      st.qty -= st.pendingSell;
      filledTrades += 1;
    }
    st.pendingSell = 0n;
    st.pendingSellStep = -1;
  }
  st.latest = close;
  const x = Math.log(Number(close));
  const af = 2 / (FAST + 1);
  const as = 2 / (SLOW + 1);
  if (!st.seeded) {
    st.ef = x;
    st.es = x;
    st.seeded = true;
  } else {
    st.ef = x * af + st.ef * (1 - af);
    st.es = x * as + st.es * (1 - as);
  }
  st.spread = st.ef - st.es;
  if (step === RECORD_STEP && st.spread > bestSpread) {
    bestSpread = st.spread;
    bestAsset = msg.asset;
  }
  if (st.qty > 0n) {
    if (st.ef < st.es) {
      const e = equity();
      const want = (e * QTY) / close;
      const sellQty = want >= st.qty ? st.qty : want;
      if (sellQty > 0n) {
        st.pendingSell = sellQty;
        st.pendingSellStep = step;
        return '{"action":"sell","pct":100}';
      }
    }
    return '{"action":"hold"}';
  }
  if (step === FALLBACK_STEP && filledTrades === 0 && bestAsset === msg.asset) {
    const e = equity();
    const spend = (e * BigInt(FALLBACK_PCT)) / 100n;
    if (spend > 0n && spend <= btc - waitingBuys()) {
      st.pendingBuy = spend;
      st.pendingBuyStep = step;
      return '{"action":"buy","pct":20}';
    }
    return '{"action":"hold"}';
  }
  if (step > GATE && st.spread > GAP) {
    const e = equity();
    const spend = (e * BigInt(BUY_PCT)) / 100n;
    if (spend > 0n && spend <= btc - waitingBuys()) {
      st.pendingBuy = spend;
      st.pendingBuyStep = step;
      return '{"action":"buy","pct":33}';
    }
  }
  return '{"action":"hold"}';
}

async function main(): Promise<void> {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    if (line.length === 0) {
      continue;
    }
    fs.writeSync(1, decide(line) + "\n");
  }
}

main();
