'use client';

import { useEffect, useRef, useState } from 'react';
import { TrendingUp, BarChart2, ChevronDown, Maximize2, RotateCcw, RotateCw, Camera, Bell, Settings } from 'lucide-react';
import type { Timeframe } from '@/lib/chartData';
import type { IndicatorConfig } from '@/lib/indicators';

interface CrosshairData {
  price: number; time: number;
  open: number; high: number; low: number; close: number; volume: number;
}

interface LiveBar {
  open: number; high: number; low: number; close: number; volume: number;
}

interface TopBarProps {
  symbol: string;
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  indicators: IndicatorConfig[];
  onOpenIndicators: () => void;
  crosshairData: CrosshairData | null;
  liveBar: LiveBar | null;
  prevClose: number | null;
}

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1D'];

function fmt(n: number): string {
  if (n >= 10000) return n.toFixed(2);
  if (n >= 1000) return n.toFixed(2);
  if (n >= 1) return n.toFixed(4);
  return n.toPrecision(5);
}

function fmtVol(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K';
  return n.toFixed(0);
}

function LivePrice({ close, open, prevClose }: { close: number; open: number; prevClose: number | null }) {
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const prevRef = useRef(close);

  useEffect(() => {
    if (close === prevRef.current) return;
    const dir = close > prevRef.current ? 'up' : 'down';
    setFlash(dir);
    prevRef.current = close;
    const t = setTimeout(() => setFlash(null), 350);
    return () => clearTimeout(t);
  }, [close]);

  const isUp = close >= open;
  const refPrice = prevClose ?? open;
  const change = close - refPrice;
  const changePct = refPrice !== 0 ? (change / refPrice) * 100 : 0;

  return (
    <div className="flex items-center gap-3">
      <div
        className={`text-base font-bold tabular-nums transition-colors duration-200 ${
          flash === 'up' ? 'text-[#26a69a]' : flash === 'down' ? 'text-[#ef5350]' : isUp ? 'text-[#26a69a]' : 'text-[#ef5350]'
        }`}
        style={{
          textShadow: flash === 'up' ? '0 0 8px #26a69a80' : flash === 'down' ? '0 0 8px #ef535080' : 'none',
        }}
      >
        {fmt(close)}
      </div>
      <div
        className={`flex items-center gap-1 text-xs font-medium px-1.5 py-0.5 rounded ${
          change >= 0 ? 'bg-[#26a69a1a] text-[#26a69a]' : 'bg-[#ef53501a] text-[#ef5350]'
        }`}
      >
        <span>{change >= 0 ? '▲' : '▼'}</span>
        <span>{Math.abs(changePct).toFixed(2)}%</span>
      </div>
    </div>
  );
}

export default function TopBar({
  symbol,
  timeframe,
  onTimeframeChange,
  indicators,
  onOpenIndicators,
  crosshairData,
  liveBar,
  prevClose,
}: TopBarProps) {
  const bar = crosshairData
    ? { open: crosshairData.open, high: crosshairData.high, low: crosshairData.low, close: crosshairData.close, volume: crosshairData.volume }
    : liveBar;

  const isCrosshair = !!crosshairData;

  return (
    <div className="flex items-center h-12 bg-[#131722] border-b border-[#1e2530] px-3 gap-2 shrink-0 select-none overflow-x-auto">
      {/* Symbol */}
      <div className="flex items-center gap-2 mr-2 shrink-0">
        <div className="w-7 h-7 rounded-full bg-[#f7931a1a] flex items-center justify-center border border-[#f7931a30]">
          <TrendingUp size={14} className="text-[#f7931a]" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="text-[#d1d4dc] text-sm font-bold">{symbol}</span>
          <span className="text-[#787b86] text-[10px]">Simulated</span>
        </div>
        <ChevronDown size={12} className="text-[#434651]" />
      </div>

      <div className="w-px h-6 bg-[#1e2530] shrink-0" />

      {/* Timeframes */}
      <div className="flex items-center gap-0.5 shrink-0">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            onClick={() => onTimeframeChange(tf)}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-all ${
              timeframe === tf
                ? 'bg-[#2196F3] text-white shadow-[0_0_8px_#2196F340]'
                : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530]'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      <div className="w-px h-6 bg-[#1e2530] shrink-0" />

      {/* Indicators button */}
      <button
        onClick={onOpenIndicators}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all shrink-0"
      >
        <BarChart2 size={14} />
        <span>Indicators</span>
        {indicators.length > 0 && (
          <span className="bg-[#2196F3] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]">
            {indicators.length}
          </span>
        )}
      </button>

      <div className="w-px h-6 bg-[#1e2530] shrink-0" />

      {/* Live price or crosshair OHLCV */}
      {bar && (
        <div className="flex items-center gap-3 text-xs shrink-0">
          {!isCrosshair && liveBar ? (
            <LivePrice close={liveBar.close} open={liveBar.open} prevClose={prevClose} />
          ) : (
            <span className={`text-sm font-bold tabular-nums ${bar.close >= bar.open ? 'text-[#26a69a]' : 'text-[#ef5350]'}`}>
              {fmt(bar.close)}
            </span>
          )}

          <span className="text-[#434651]">|</span>

          <span className="text-[#787b86]">
            O <span className="text-[#d1d4dc] font-medium">{fmt(bar.open)}</span>
          </span>
          <span className="text-[#787b86]">
            H <span className="text-[#26a69a] font-medium">{fmt(bar.high)}</span>
          </span>
          <span className="text-[#787b86]">
            L <span className="text-[#ef5350] font-medium">{fmt(bar.low)}</span>
          </span>
          <span className="text-[#787b86]">
            C <span className={`font-medium ${bar.close >= bar.open ? 'text-[#26a69a]' : 'text-[#ef5350]'}`}>{fmt(bar.close)}</span>
          </span>
          <span className="text-[#787b86]">
            Vol <span className="text-[#d1d4dc]">{fmtVol(bar.volume)}</span>
          </span>
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Right controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button title="Undo" className="w-7 h-7 flex items-center justify-center rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all">
          <RotateCcw size={13} />
        </button>
        <button title="Redo" className="w-7 h-7 flex items-center justify-center rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all">
          <RotateCw size={13} />
        </button>
        <button title="Screenshot" className="w-7 h-7 flex items-center justify-center rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all">
          <Camera size={13} />
        </button>
        <button title="Alerts" className="w-7 h-7 flex items-center justify-center rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all">
          <Bell size={13} />
        </button>
        <button title="Settings" className="w-7 h-7 flex items-center justify-center rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all">
          <Settings size={13} />
        </button>
        <button title="Fullscreen" className="w-7 h-7 flex items-center justify-center rounded text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530] transition-all">
          <Maximize2 size={13} />
        </button>

        {/* Live badge */}
        <div className="flex items-center gap-1.5 ml-1 px-2.5 py-1 rounded bg-[#26a69a12] border border-[#26a69a30]">
          <div className="w-1.5 h-1.5 rounded-full bg-[#26a69a] animate-pulse" />
          <span className="text-[10px] font-semibold text-[#26a69a] tracking-wider">LIVE</span>
        </div>
      </div>
    </div>
  );
}
