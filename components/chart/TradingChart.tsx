'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type CandlestickData,
  type HistogramData,
} from 'lightweight-charts';
import type { OHLCV, Timeframe } from '@/lib/chartData';
import { getChartData } from '@/lib/chartData';
import {
  calcSMA,
  calcEMA,
  calcBollingerBands,
  calcMACD,
  calcRSI,
  calcStochastic,
  calcATR,
  calcVWAP,
  type IndicatorConfig,
} from '@/lib/indicators';
import { realtimeService } from '@/lib/realtimeData';
import DrawingCanvas from './DrawingCanvas';
import type { Drawing, DrawingTool } from './types';

const CHART_BG = '#131722';
const GRID_COLOR = '#1e2530';
const TEXT_COLOR = '#787b86';
const UP_COLOR = '#26a69a';
const DOWN_COLOR = '#ef5350';

interface TradingChartProps {
  timeframe: Timeframe;
  indicators: IndicatorConfig[];
  activeTool: DrawingTool;
  drawings: Drawing[];
  onDrawingsChange: (d: Drawing[]) => void;
  activeColor: string;
  lineWidth: number;
  activeStyle: 'solid' | 'dashed' | 'dotted';
  onCrosshairMove?: (data: {
    price: number; time: number;
    open: number; high: number; low: number; close: number; volume: number;
  } | null) => void;
  onLiveTick?: (data: { close: number; open: number; high: number; low: number; volume: number; isNew: boolean }) => void;
}

const BASE_CHART_OPTIONS = {
  layout: { background: { type: ColorType.Solid, color: CHART_BG }, textColor: TEXT_COLOR },
  grid: { vertLines: { color: GRID_COLOR }, horzLines: { color: GRID_COLOR } },
  crosshair: { mode: CrosshairMode.Normal },
  rightPriceScale: { borderColor: GRID_COLOR },
  timeScale: { borderColor: GRID_COLOR, timeVisible: true, secondsVisible: false },
  handleScroll: true,
  handleScale: true,
};

function makeSubChart(container: HTMLDivElement): IChartApi {
  return createChart(container, {
    ...BASE_CHART_OPTIONS,
    timeScale: { borderColor: GRID_COLOR, visible: false },
  });
}

export default function TradingChart({
  timeframe,
  indicators,
  activeTool,
  drawings,
  onDrawingsChange,
  activeColor,
  lineWidth,
  activeStyle,
  onCrosshairMove,
  onLiveTick,
}: TradingChartProps) {
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);
  const macdChartRef = useRef<IChartApi | null>(null);
  const stochContainerRef = useRef<HTMLDivElement>(null);
  const stochChartRef = useRef<IChartApi | null>(null);
  const atrContainerRef = useRef<HTMLDivElement>(null);
  const atrChartRef = useRef<IChartApi | null>(null);

  const overlaySeriesRef = useRef<Map<string, ISeriesApi<SeriesType>[]>>(new Map());
  const liveBarRef = useRef<OHLCV | null>(null);
  const histDataRef = useRef<OHLCV[]>([]);
  const subChartObserversRef = useRef<Map<string, ResizeObserver>>(new Map());

  const [mainSize, setMainSize] = useState({ width: 0, height: 0 });

  const showRSI = indicators.some((i) => i.type === 'RSI' && i.visible);
  const showMACD = indicators.some((i) => i.type === 'MACD' && i.visible);
  const showStoch = indicators.some((i) => i.type === 'Stochastic' && i.visible);
  const showATR = indicators.some((i) => i.type === 'ATR' && i.visible);

  const safeRemove = (ref: React.MutableRefObject<IChartApi | null>) => {
    if (ref.current) { try { ref.current.remove(); } catch {} ref.current = null; }
  };

  const allSubCharts = useCallback(
    () => [rsiChartRef.current, macdChartRef.current, stochChartRef.current, atrChartRef.current],
    []
  );

  const syncFromMain = useCallback(() => {
    const main = mainChartRef.current;
    if (!main) return;
    const range = main.timeScale().getVisibleLogicalRange();
    if (!range) return;
    allSubCharts().forEach((c) => {
      if (c) try { c.timeScale().setVisibleLogicalRange(range); } catch {}
    });
  }, [allSubCharts]);

  // Update overlay indicator last bar when live data changes
  const updateOverlayIndicators = useCallback((liveBar: OHLCV) => {
    const chart = mainChartRef.current;
    const data = histDataRef.current;
    if (!chart || !data.length) return;

    const extendedData = [...data.slice(-100), liveBar];

    for (const ind of indicators) {
      if (!ind.visible || !ind.overlay) continue;
      const seriesList = overlaySeriesRef.current.get(ind.id);
      if (!seriesList?.length) continue;

      try {
        if (ind.type === 'SMA') {
          const pts = calcSMA(extendedData, ind.params.period);
          const last = pts[pts.length - 1];
          if (last) seriesList[0].update({ time: liveBar.time as any, value: last.value });
        } else if (ind.type === 'EMA') {
          const pts = calcEMA(extendedData, ind.params.period);
          const last = pts[pts.length - 1];
          if (last) seriesList[0].update({ time: liveBar.time as any, value: last.value });
        } else if (ind.type === 'BB') {
          const bb = calcBollingerBands(extendedData, ind.params.period, ind.params.stdDev);
          const lastU = bb.upper[bb.upper.length - 1];
          const lastM = bb.middle[bb.middle.length - 1];
          const lastL = bb.lower[bb.lower.length - 1];
          if (lastU) seriesList[0].update({ time: liveBar.time as any, value: lastU.value });
          if (lastM) seriesList[1].update({ time: liveBar.time as any, value: lastM.value });
          if (lastL) seriesList[2].update({ time: liveBar.time as any, value: lastL.value });
        } else if (ind.type === 'VWAP') {
          const { vwap } = calcVWAP(extendedData);
          const last = vwap[vwap.length - 1];
          if (last) seriesList[0].update({ time: liveBar.time as any, value: last.value });
        }
      } catch {}
    }
  }, [indicators]);

  // Init main chart
  useEffect(() => {
    const container = mainContainerRef.current;
    if (!container) return;

    realtimeService.stop();
    safeRemove(mainChartRef);
    overlaySeriesRef.current.clear();

    const chart = createChart(container, {
      ...BASE_CHART_OPTIONS,
      rightPriceScale: { borderColor: GRID_COLOR, scaleMargins: { top: 0.08, bottom: 0.25 } },
    });
    mainChartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: UP_COLOR, downColor: DOWN_COLOR,
      borderUpColor: UP_COLOR, borderDownColor: DOWN_COLOR,
      wickUpColor: UP_COLOR, wickDownColor: DOWN_COLOR,
    });
    candleSeriesRef.current = candleSeries;

    const volSeries = chart.addSeries(HistogramSeries, {
      color: UP_COLOR, priceFormat: { type: 'volume' }, priceScaleId: 'volume',
    });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    volumeSeriesRef.current = volSeries;

    const data = getChartData(timeframe);
    histDataRef.current = data;

    candleSeries.setData(
      data.map((d) => ({ time: d.time as any, open: d.open, high: d.high, low: d.low, close: d.close }))
    );
    volSeries.setData(
      data.map((d) => ({
        time: d.time as any, value: d.volume,
        color: d.close >= d.open ? UP_COLOR + '80' : DOWN_COLOR + '80',
      }))
    );

    chart.subscribeCrosshairMove((param) => {
      if (!param || !param.time) { onCrosshairMove?.(null); return; }
      const bar = param.seriesData.get(candleSeries) as CandlestickData | undefined;
      const vol = param.seriesData.get(volSeries) as HistogramData | undefined;
      if (bar && 'open' in bar) {
        onCrosshairMove?.({
          price: bar.close, time: param.time as number,
          open: bar.open, high: bar.high, low: bar.low, close: bar.close,
          volume: vol?.value ?? 0,
        });
      }
    });

    chart.timeScale().subscribeVisibleLogicalRangeChange(syncFromMain);
    chart.timeScale().fitContent();

    // Start realtime feed
    const lastBar = data[data.length - 1];
    realtimeService.start(timeframe, lastBar);

    const obs = new ResizeObserver(() => {
      if (!container || !chart) return;
      chart.resize(container.offsetWidth, container.offsetHeight);
      setMainSize({ width: container.offsetWidth, height: container.offsetHeight });
    });
    obs.observe(container);
    setMainSize({ width: container.offsetWidth, height: container.offsetHeight });

    return () => {
      obs.disconnect();
      realtimeService.stop();
      overlaySeriesRef.current.clear();
      safeRemove(mainChartRef);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeframe]);

  // Subscribe to live ticks
  useEffect(() => {
    const unsub = realtimeService.subscribe(({ bar, isNew }) => {
      liveBarRef.current = bar;

      const cs = candleSeriesRef.current;
      const vs = volumeSeriesRef.current;
      if (!cs || !vs) return;

      try {
        cs.update({
          time: bar.time as any,
          open: bar.open, high: bar.high, low: bar.low, close: bar.close,
        });
        vs.update({
          time: bar.time as any,
          value: bar.volume,
          color: bar.close >= bar.open ? UP_COLOR + '80' : DOWN_COLOR + '80',
        });
      } catch {}

      onLiveTick?.({ close: bar.close, open: bar.open, high: bar.high, low: bar.low, volume: bar.volume, isNew });

      // Update overlay indicators on each tick for smooth experience
      updateOverlayIndicators(bar);
    });

    return unsub;
  }, [updateOverlayIndicators, onLiveTick]);

  // Overlay indicators (SMA, EMA, BB, VWAP)
  useEffect(() => {
    const chart = mainChartRef.current;
    const data = getChartData(timeframe);
    if (!chart || !data.length) return;

    const existing = overlaySeriesRef.current;
    const toRemove = new Set(existing.keys());

    for (const ind of indicators) {
      if (!ind.visible || !ind.overlay) continue;
      toRemove.delete(ind.id);
      if (existing.has(ind.id)) continue;

      const seriesList: ISeriesApi<SeriesType>[] = [];

      if (ind.type === 'SMA') {
        const pts = calcSMA(data, ind.params.period);
        const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, crosshairMarkerVisible: false, title: `SMA ${ind.params.period}` });
        s.setData(pts.map((p) => ({ time: p.time as any, value: p.value })));
        seriesList.push(s);
      } else if (ind.type === 'EMA') {
        const pts = calcEMA(data, ind.params.period);
        const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 1, crosshairMarkerVisible: false, title: `EMA ${ind.params.period}` });
        s.setData(pts.map((p) => ({ time: p.time as any, value: p.value })));
        seriesList.push(s);
      } else if (ind.type === 'BB') {
        const bb = calcBollingerBands(data, ind.params.period, ind.params.stdDev);
        const base = { color: ind.color, lineWidth: 1 as const, crosshairMarkerVisible: false };
        const upper = chart.addSeries(LineSeries, { ...base, lineStyle: LineStyle.Dashed, title: 'BB Upper' });
        const middle = chart.addSeries(LineSeries, { ...base, title: 'BB Mid' });
        const lower = chart.addSeries(LineSeries, { ...base, lineStyle: LineStyle.Dashed, title: 'BB Lower' });
        upper.setData(bb.upper.map((p) => ({ time: p.time as any, value: p.value })));
        middle.setData(bb.middle.map((p) => ({ time: p.time as any, value: p.value })));
        lower.setData(bb.lower.map((p) => ({ time: p.time as any, value: p.value })));
        seriesList.push(upper, middle, lower);
      } else if (ind.type === 'VWAP') {
        const { vwap } = calcVWAP(data);
        const s = chart.addSeries(LineSeries, { color: ind.color, lineWidth: 2, crosshairMarkerVisible: false, title: 'VWAP' });
        s.setData(vwap.map((p) => ({ time: p.time as any, value: p.value })));
        seriesList.push(s);
      }

      if (seriesList.length > 0) existing.set(ind.id, seriesList);
    }

    toRemove.forEach((id) => {
      const sl = existing.get(id);
      sl?.forEach((s) => { try { chart.removeSeries(s); } catch {} });
      existing.delete(id);
    });
  }, [indicators, timeframe]);

  const setupSubPanel = useCallback(
    (
      key: string,
      containerRef: React.RefObject<HTMLDivElement | null>,
      chartRef: React.MutableRefObject<IChartApi | null>,
      renderFn: (chart: IChartApi, data: OHLCV[]) => void,
      visible: boolean
    ) => {
      if (!visible) {
        safeRemove(chartRef);
        const obs = subChartObserversRef.current.get(key);
        if (obs) { obs.disconnect(); subChartObserversRef.current.delete(key); }
        return;
      }
      const container = containerRef.current;
      if (!container || chartRef.current) return;

      const subChart = makeSubChart(container);
      chartRef.current = subChart;
      const data = getChartData(timeframe);
      renderFn(subChart, data);

      const main = mainChartRef.current;
      if (main) {
        const range = main.timeScale().getVisibleLogicalRange();
        if (range) try { subChart.timeScale().setVisibleLogicalRange(range); } catch {}
      }

      subChart.timeScale().subscribeVisibleLogicalRangeChange(() => {
        const range = subChart.timeScale().getVisibleLogicalRange();
        if (!range) return;
        mainChartRef.current?.timeScale().setVisibleLogicalRange(range);
        allSubCharts().forEach((c) => {
          if (c && c !== subChart) try { c.timeScale().setVisibleLogicalRange(range); } catch {}
        });
      });

      const obs = new ResizeObserver(() => {
        if (container && subChart) subChart.resize(container.offsetWidth, container.offsetHeight);
      });
      obs.observe(container);
      subChartObserversRef.current.set(key, obs);
    },
    [timeframe, allSubCharts]
  );

  useEffect(() => {
    const rsiInd = indicators.find((i) => i.type === 'RSI');
    setupSubPanel('rsi', rsiContainerRef, rsiChartRef, (chart, data) => {
      const color = rsiInd?.color ?? '#E91E63';
      const period = rsiInd?.params.period ?? 14;
      const { rsi } = calcRSI(data, period);
      chart.addSeries(LineSeries, { color, lineWidth: 1, title: `RSI ${period}` })
        .setData(rsi.map((p) => ({ time: p.time as any, value: p.value })));
      chart.addSeries(LineSeries, { color: '#787b86', lineWidth: 1, lineStyle: LineStyle.Dashed })
        .setData(rsi.map((p) => ({ time: p.time as any, value: 70 })));
      chart.addSeries(LineSeries, { color: '#787b86', lineWidth: 1, lineStyle: LineStyle.Dashed })
        .setData(rsi.map((p) => ({ time: p.time as any, value: 30 })));
    }, showRSI);
  }, [showRSI, indicators, timeframe, setupSubPanel]);

  useEffect(() => {
    const macdInd = indicators.find((i) => i.type === 'MACD');
    setupSubPanel('macd', macdContainerRef, macdChartRef, (chart, data) => {
      const color = macdInd?.color ?? '#2196F3';
      const fast = macdInd?.params.fast ?? 12;
      const slow = macdInd?.params.slow ?? 26;
      const signal = macdInd?.params.signal ?? 9;
      const macdData = calcMACD(data, fast, slow, signal);
      chart.addSeries(LineSeries, { color, lineWidth: 1, title: 'MACD' })
        .setData(macdData.macd.map((p) => ({ time: p.time as any, value: p.value })));
      chart.addSeries(LineSeries, { color: '#FF9800', lineWidth: 1, title: 'Signal' })
        .setData(macdData.signal.map((p) => ({ time: p.time as any, value: p.value })));
      chart.addSeries(HistogramSeries, { title: 'Hist' })
        .setData(macdData.histogram.map((p) => ({ time: p.time as any, value: p.value, color: p.color })));
    }, showMACD);
  }, [showMACD, indicators, timeframe, setupSubPanel]);

  useEffect(() => {
    const stochInd = indicators.find((i) => i.type === 'Stochastic');
    setupSubPanel('stoch', stochContainerRef, stochChartRef, (chart, data) => {
      const color = stochInd?.color ?? '#00BCD4';
      const kPeriod = stochInd?.params.kPeriod ?? 14;
      const dPeriod = stochInd?.params.dPeriod ?? 3;
      const stoch = calcStochastic(data, kPeriod, dPeriod);
      chart.addSeries(LineSeries, { color, lineWidth: 1, title: `%K(${kPeriod})` })
        .setData(stoch.k.map((p) => ({ time: p.time as any, value: p.value })));
      chart.addSeries(LineSeries, { color: '#FF9800', lineWidth: 1, title: `%D(${dPeriod})` })
        .setData(stoch.d.map((p) => ({ time: p.time as any, value: p.value })));
      chart.addSeries(LineSeries, { color: '#787b86', lineWidth: 1, lineStyle: LineStyle.Dashed })
        .setData(stoch.k.map((p) => ({ time: p.time as any, value: 80 })));
      chart.addSeries(LineSeries, { color: '#787b86', lineWidth: 1, lineStyle: LineStyle.Dashed })
        .setData(stoch.k.map((p) => ({ time: p.time as any, value: 20 })));
    }, showStoch);
  }, [showStoch, indicators, timeframe, setupSubPanel]);

  useEffect(() => {
    const atrInd = indicators.find((i) => i.type === 'ATR');
    setupSubPanel('atr', atrContainerRef, atrChartRef, (chart, data) => {
      const color = atrInd?.color ?? '#FF5722';
      const period = atrInd?.params.period ?? 14;
      const { atr } = calcATR(data, period);
      chart.addSeries(LineSeries, { color, lineWidth: 1, title: `ATR(${period})` })
        .setData(atr.map((p) => ({ time: p.time as any, value: p.value })));
    }, showATR);
  }, [showATR, indicators, timeframe, setupSubPanel]);

  const SUB_PANEL_HEIGHT = 120;

  return (
    <div className="flex flex-col w-full h-full bg-[#131722] overflow-hidden">
      <div className="relative flex-1 min-h-0">
        <div ref={mainContainerRef} className="w-full h-full" />
        <DrawingCanvas
          chart={mainChartRef.current}
          series={candleSeriesRef.current as ISeriesApi<SeriesType> | null}
          activeTool={activeTool}
          drawings={drawings}
          onDrawingsChange={onDrawingsChange}
          activeColor={activeColor}
          lineWidth={lineWidth}
          activeStyle={activeStyle}
          width={mainSize.width}
          height={mainSize.height}
        />
      </div>

      {showRSI && (
        <div className="relative border-t border-[#1e2530] shrink-0" style={{ height: SUB_PANEL_HEIGHT }}>
          <span className="absolute top-1 left-2 text-[10px] text-[#787b86] z-10 pointer-events-none">RSI</span>
          <div ref={rsiContainerRef} className="w-full h-full" />
        </div>
      )}
      {showMACD && (
        <div className="relative border-t border-[#1e2530] shrink-0" style={{ height: SUB_PANEL_HEIGHT }}>
          <span className="absolute top-1 left-2 text-[10px] text-[#787b86] z-10 pointer-events-none">MACD</span>
          <div ref={macdContainerRef} className="w-full h-full" />
        </div>
      )}
      {showStoch && (
        <div className="relative border-t border-[#1e2530] shrink-0" style={{ height: SUB_PANEL_HEIGHT }}>
          <span className="absolute top-1 left-2 text-[10px] text-[#787b86] z-10 pointer-events-none">Stochastic</span>
          <div ref={stochContainerRef} className="w-full h-full" />
        </div>
      )}
      {showATR && (
        <div className="relative border-t border-[#1e2530] shrink-0" style={{ height: SUB_PANEL_HEIGHT }}>
          <span className="absolute top-1 left-2 text-[10px] text-[#787b86] z-10 pointer-events-none">ATR</span>
          <div ref={atrContainerRef} className="w-full h-full" />
        </div>
      )}
    </div>
  );
}
