'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import TopBar from '@/components/chart/TopBar';
import DrawingToolbar from '@/components/chart/DrawingToolbar';
import IndicatorModal from '@/components/chart/IndicatorModal';
import type { Timeframe } from '@/lib/chartData';
import { getChartData } from '@/lib/chartData';
import type { IndicatorConfig } from '@/lib/indicators';
import type { Drawing, DrawingTool } from '@/components/chart/types';

const TradingChart = dynamic(() => import('@/components/chart/TradingChart'), { ssr: false });

interface LiveBar {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface CrosshairData {
  price: number;
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export default function Home() {
  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [indicators, setIndicators] = useState<IndicatorConfig[]>([]);
  const [indicatorModalOpen, setIndicatorModalOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawingTool>('cursor');
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [activeColor, setActiveColor] = useState('#ef5350');
  const [lineWidth, setLineWidth] = useState(1);
  const [activeStyle, setActiveStyle] = useState<'solid' | 'dashed' | 'dotted'>('solid');
  const [crosshairData, setCrosshairData] = useState<CrosshairData | null>(null);
  const [liveBar, setLiveBar] = useState<LiveBar | null>(null);
  const [prevClose, setPrevClose] = useState<number | null>(null);
  const prevCloseRef = useRef<number | null>(null);

  useEffect(() => {
    const data = getChartData(timeframe);
    if (data.length > 0) {
      const last = data[data.length - 1];
      setLiveBar({ open: last.open, high: last.high, low: last.low, close: last.close, volume: last.volume });
      const prev = data[data.length - 2];
      prevCloseRef.current = prev?.close ?? null;
      setPrevClose(prev?.close ?? null);
    }
  }, [timeframe]);

  const handleAddIndicator = useCallback((config: IndicatorConfig) => {
    setIndicators((prev) => [...prev, config]);
  }, []);

  const handleRemoveIndicator = useCallback((id: string) => {
    setIndicators((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const handleTimeframeChange = useCallback((tf: Timeframe) => {
    setTimeframe(tf);
    setDrawings([]);
    setCrosshairData(null);
  }, []);

  const handleLiveTick = useCallback(
    (data: { close: number; open: number; high: number; low: number; volume: number; isNew: boolean }) => {
      setLiveBar({ open: data.open, high: data.high, low: data.low, close: data.close, volume: data.volume });
    },
    []
  );

  const displayBar = crosshairData
    ? { open: crosshairData.open, high: crosshairData.high, low: crosshairData.low, close: crosshairData.close, volume: crosshairData.volume }
    : liveBar;

  return (
    <div className="flex flex-col h-screen w-screen bg-[#131722] overflow-hidden">
      <TopBar
        symbol="BTC/USD"
        timeframe={timeframe}
        onTimeframeChange={handleTimeframeChange}
        indicators={indicators}
        onOpenIndicators={() => setIndicatorModalOpen(true)}
        crosshairData={crosshairData}
        liveBar={liveBar}
        prevClose={prevCloseRef.current}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <DrawingToolbar
          activeTool={activeTool}
          onToolChange={setActiveTool}
          activeColor={activeColor}
          onColorChange={setActiveColor}
          lineWidth={lineWidth}
          onLineWidthChange={setLineWidth}
          activeStyle={activeStyle}
          onStyleChange={setActiveStyle}
          onClearAll={() => setDrawings([])}
        />

        <div className="flex-1 min-w-0 h-full">
          <TradingChart
            timeframe={timeframe}
            indicators={indicators}
            activeTool={activeTool}
            drawings={drawings}
            onDrawingsChange={setDrawings}
            activeColor={activeColor}
            lineWidth={lineWidth}
            activeStyle={activeStyle}
            onCrosshairMove={setCrosshairData}
            onLiveTick={handleLiveTick}
          />
        </div>
      </div>

      <IndicatorModal
        open={indicatorModalOpen}
        onClose={() => setIndicatorModalOpen(false)}
        activeIndicators={indicators}
        onAdd={handleAddIndicator}
        onRemove={handleRemoveIndicator}
      />
    </div>
  );
}
