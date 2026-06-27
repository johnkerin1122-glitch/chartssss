import type { OHLCV } from './chartData';

export interface LinePoint {
  time: number;
  value: number;
}

export interface HistogramPoint {
  time: number;
  value: number;
  color?: string;
}

export function calcSMA(data: OHLCV[], period: number): LinePoint[] {
  const result: LinePoint[] = [];
  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j].close;
    }
    result.push({ time: data[i].time, value: sum / period });
  }
  return result;
}

export function calcEMA(data: OHLCV[], period: number): LinePoint[] {
  const result: LinePoint[] = [];
  const k = 2 / (period + 1);
  let ema = data[0].close;
  for (let i = 1; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
    if (i >= period - 1) {
      result.push({ time: data[i].time, value: ema });
    }
  }
  return result;
}

export interface BollingerBands {
  upper: LinePoint[];
  middle: LinePoint[];
  lower: LinePoint[];
}

export function calcBollingerBands(data: OHLCV[], period = 20, stdDev = 2): BollingerBands {
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];

  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1).map((d) => d.close);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    const time = data[i].time;
    upper.push({ time, value: mean + stdDev * sd });
    middle.push({ time, value: mean });
    lower.push({ time, value: mean - stdDev * sd });
  }

  return { upper, middle, lower };
}

export interface MACDData {
  macd: LinePoint[];
  signal: LinePoint[];
  histogram: HistogramPoint[];
}

function emaRaw(data: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const result: number[] = new Array(data.length).fill(0);
  result[0] = data[0];
  for (let i = 1; i < data.length; i++) {
    result[i] = data[i] * k + result[i - 1] * (1 - k);
  }
  return result;
}

export function calcMACD(data: OHLCV[], fast = 12, slow = 26, signal = 9): MACDData {
  const closes = data.map((d) => d.close);
  const fastEMA = emaRaw(closes, fast);
  const slowEMA = emaRaw(closes, slow);
  const macdLine = fastEMA.map((v, i) => v - slowEMA[i]);
  const signalEMA = emaRaw(macdLine, signal);

  const macd: LinePoint[] = [];
  const signalLine: LinePoint[] = [];
  const histogram: HistogramPoint[] = [];

  for (let i = slow + signal - 2; i < data.length; i++) {
    const time = data[i].time;
    const m = macdLine[i];
    const s = signalEMA[i];
    const h = m - s;
    macd.push({ time, value: m });
    signalLine.push({ time, value: s });
    histogram.push({ time, value: h, color: h >= 0 ? '#26a69a' : '#ef5350' });
  }

  return { macd, signal: signalLine, histogram };
}

export interface RSIData {
  rsi: LinePoint[];
}

export function calcRSI(data: OHLCV[], period = 14): RSIData {
  const rsi: LinePoint[] = [];
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = data[i].close - data[i - 1].close;
    if (diff > 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < data.length; i++) {
    const diff = data[i].close - data[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi.push({ time: data[i].time, value: 100 - 100 / (1 + rs) });
  }

  return { rsi };
}

export interface StochasticData {
  k: LinePoint[];
  d: LinePoint[];
}

export function calcStochastic(data: OHLCV[], kPeriod = 14, dPeriod = 3): StochasticData {
  const kValues: LinePoint[] = [];

  for (let i = kPeriod - 1; i < data.length; i++) {
    const slice = data.slice(i - kPeriod + 1, i + 1);
    const highest = Math.max(...slice.map((d) => d.high));
    const lowest = Math.min(...slice.map((d) => d.low));
    const k = highest === lowest ? 50 : ((data[i].close - lowest) / (highest - lowest)) * 100;
    kValues.push({ time: data[i].time, value: k });
  }

  const dValues: LinePoint[] = [];
  for (let i = dPeriod - 1; i < kValues.length; i++) {
    const avg = kValues.slice(i - dPeriod + 1, i + 1).reduce((a, b) => a + b.value, 0) / dPeriod;
    dValues.push({ time: kValues[i].time, value: avg });
  }

  return { k: kValues, d: dValues };
}

export interface ATRData {
  atr: LinePoint[];
}

export function calcATR(data: OHLCV[], period = 14): ATRData {
  const trs: number[] = [];
  for (let i = 1; i < data.length; i++) {
    const tr = Math.max(
      data[i].high - data[i].low,
      Math.abs(data[i].high - data[i - 1].close),
      Math.abs(data[i].low - data[i - 1].close)
    );
    trs.push(tr);
  }

  const atr: LinePoint[] = [];
  let avg = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    avg = (avg * (period - 1) + trs[i]) / period;
    atr.push({ time: data[i + 1].time, value: avg });
  }

  return { atr };
}

export interface VWAPData {
  vwap: LinePoint[];
}

export function calcVWAP(data: OHLCV[]): VWAPData {
  const vwap: LinePoint[] = [];
  let cumulativeTPV = 0;
  let cumulativeVolume = 0;

  for (const bar of data) {
    const typicalPrice = (bar.high + bar.low + bar.close) / 3;
    cumulativeTPV += typicalPrice * bar.volume;
    cumulativeVolume += bar.volume;
    vwap.push({ time: bar.time, value: cumulativeTPV / cumulativeVolume });
  }

  return { vwap };
}

export type IndicatorType =
  | 'SMA'
  | 'EMA'
  | 'BB'
  | 'MACD'
  | 'RSI'
  | 'Stochastic'
  | 'ATR'
  | 'VWAP'
  | 'Volume';

export interface IndicatorConfig {
  id: string;
  type: IndicatorType;
  params: Record<string, number>;
  color: string;
  visible: boolean;
  overlay: boolean;
}

export const INDICATOR_DEFAULTS: Record<IndicatorType, { params: Record<string, number>; color: string; overlay: boolean }> = {
  SMA: { params: { period: 20 }, color: '#2196F3', overlay: true },
  EMA: { params: { period: 9 }, color: '#FF9800', overlay: true },
  BB: { params: { period: 20, stdDev: 2 }, color: '#9C27B0', overlay: true },
  MACD: { params: { fast: 12, slow: 26, signal: 9 }, color: '#2196F3', overlay: false },
  RSI: { params: { period: 14 }, color: '#E91E63', overlay: false },
  Stochastic: { params: { kPeriod: 14, dPeriod: 3 }, color: '#00BCD4', overlay: false },
  ATR: { params: { period: 14 }, color: '#FF5722', overlay: false },
  VWAP: { params: {}, color: '#FFEB3B', overlay: true },
  Volume: { params: {}, color: '#26a69a', overlay: false },
};
