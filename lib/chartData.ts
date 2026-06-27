export interface OHLCV {
  time: number; // unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1D';

const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1D': 86400,
};

function gaussianRandom(mean: number, std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + std * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export function generateOHLCV(timeframe: Timeframe, bars = 500): OHLCV[] {
  const intervalSeconds = TIMEFRAME_SECONDS[timeframe];
  const now = Math.floor(Date.now() / 1000);
  const startTime = now - bars * intervalSeconds;

  const data: OHLCV[] = [];
  let price = 43250 + Math.random() * 2000;
  const volatility = 0.008;
  const trend = 0.0001;

  for (let i = 0; i < bars; i++) {
    const time = startTime + i * intervalSeconds;
    const open = price;

    const numTicks = Math.floor(Math.random() * 8) + 4;
    let high = open;
    let low = open;
    let close = open;

    for (let t = 0; t < numTicks; t++) {
      const change = gaussianRandom(trend, volatility) * open;
      close = Math.max(close + change, open * 0.5);
      high = Math.max(high, close);
      low = Math.min(low, close);
    }

    const wick = Math.abs(gaussianRandom(0, volatility * 0.5)) * open;
    high += wick;
    low -= wick * 0.5;
    low = Math.max(low, 0.001);

    const volume = Math.abs(gaussianRandom(1200000, 400000)) + 100000;

    data.push({ time, open, high, low, close, volume });
    price = close;
  }

  return data;
}

const cache: Partial<Record<Timeframe, OHLCV[]>> = {};

export function getChartData(timeframe: Timeframe): OHLCV[] {
  if (!cache[timeframe]) {
    cache[timeframe] = generateOHLCV(timeframe);
  }
  return cache[timeframe]!;
}
