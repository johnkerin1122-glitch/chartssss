import type { OHLCV, Timeframe } from './chartData';

export interface LiveTick {
  bar: OHLCV;
  isNew: boolean;
}

export type TickHandler = (tick: LiveTick) => void;

const TICK_INTERVAL_MS = 250;
const NEW_CANDLE_EVERY_MS = 8000;

function gaussianRandom(std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return std * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

class RealtimeService {
  private handlers = new Set<TickHandler>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private candleTimer: ReturnType<typeof setInterval> | null = null;
  private currentBar: OHLCV | null = null;
  private currentTimeframe: Timeframe = '15m';
  private nextCandleTime = 0;
  private volatility = 0.0012;
  private trend = 0;

  subscribe(handler: TickHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  start(timeframe: Timeframe, lastHistoricalBar: OHLCV) {
    this.stop();
    this.currentTimeframe = timeframe;
    this.volatility = this.getVolatility(timeframe);

    const tfSeconds = this.timeframeSeconds(timeframe);
    const now = Math.floor(Date.now() / 1000);
    const alignedNow = Math.floor(now / tfSeconds) * tfSeconds;

    this.currentBar = {
      time: alignedNow,
      open: lastHistoricalBar.close,
      high: lastHistoricalBar.close,
      low: lastHistoricalBar.close,
      close: lastHistoricalBar.close,
      volume: 0,
    };

    this.nextCandleTime = Date.now() + NEW_CANDLE_EVERY_MS;
    this.trend = (Math.random() - 0.5) * 0.0002;

    this.tickTimer = setInterval(() => this.tick(), TICK_INTERVAL_MS);
    this.candleTimer = setInterval(() => this.newCandle(), NEW_CANDLE_EVERY_MS);
  }

  stop() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.candleTimer) clearInterval(this.candleTimer);
    this.tickTimer = null;
    this.candleTimer = null;
    this.currentBar = null;
  }

  private tick() {
    if (!this.currentBar) return;

    const price = this.currentBar.close;
    const move = gaussianRandom(this.volatility) * price + this.trend * price;
    const newClose = Math.max(price + move, 0.00001);

    this.currentBar = {
      ...this.currentBar,
      high: Math.max(this.currentBar.high, newClose),
      low: Math.min(this.currentBar.low, newClose),
      close: newClose,
      volume: this.currentBar.volume + Math.abs(gaussianRandom(80000)) + 10000,
    };

    this.emit({ bar: { ...this.currentBar }, isNew: false });
  }

  private newCandle() {
    if (!this.currentBar) return;

    const tfSeconds = this.timeframeSeconds(this.currentTimeframe);
    const nextTime = this.currentBar.time + tfSeconds;

    this.trend = (Math.random() - 0.5) * 0.0003;

    this.currentBar = {
      time: nextTime,
      open: this.currentBar.close,
      high: this.currentBar.close,
      low: this.currentBar.close,
      close: this.currentBar.close,
      volume: 0,
    };

    this.emit({ bar: { ...this.currentBar }, isNew: true });
  }

  private emit(tick: LiveTick) {
    this.handlers.forEach((h) => {
      try { h(tick); } catch {}
    });
  }

  private timeframeSeconds(tf: Timeframe): number {
    const map: Record<Timeframe, number> = {
      '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1D': 86400,
    };
    return map[tf];
  }

  private getVolatility(tf: Timeframe): number {
    const map: Record<Timeframe, number> = {
      '1m': 0.0006, '5m': 0.0009, '15m': 0.0012, '1h': 0.0016, '4h': 0.002, '1D': 0.003,
    };
    return map[tf];
  }
}

export const realtimeService = new RealtimeService();
