'use client';

import { useState } from 'react';
import { X, Search, Plus, Check, Info } from 'lucide-react';
import type { IndicatorConfig, IndicatorType } from '@/lib/indicators';
import { INDICATOR_DEFAULTS } from '@/lib/indicators';

const INDICATOR_INFO: Record<IndicatorType, { description: string; category: string }> = {
  SMA: { description: 'Simple Moving Average — arithmetic mean over N periods', category: 'Moving Averages' },
  EMA: { description: 'Exponential Moving Average — weighted recent prices more heavily', category: 'Moving Averages' },
  BB: { description: 'Bollinger Bands — volatility bands above and below SMA', category: 'Volatility' },
  MACD: { description: 'Moving Average Convergence/Divergence — trend & momentum', category: 'Momentum' },
  RSI: { description: 'Relative Strength Index — overbought/oversold (0–100)', category: 'Momentum' },
  Stochastic: { description: 'Stochastic Oscillator — momentum relative to range', category: 'Momentum' },
  ATR: { description: 'Average True Range — measures market volatility', category: 'Volatility' },
  VWAP: { description: 'Volume Weighted Average Price — benchmark for intraday price', category: 'Volume' },
  Volume: { description: 'Trading volume histogram shown below price chart', category: 'Volume' },
};

const CATEGORIES = ['All', 'Moving Averages', 'Momentum', 'Volatility', 'Volume'];

interface IndicatorModalProps {
  open: boolean;
  onClose: () => void;
  activeIndicators: IndicatorConfig[];
  onAdd: (config: IndicatorConfig) => void;
  onRemove: (id: string) => void;
}

function uuid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function IndicatorModal({ open, onClose, activeIndicators, onAdd, onRemove }: IndicatorModalProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  if (!open) return null;

  const allTypes = Object.keys(INDICATOR_DEFAULTS) as IndicatorType[];
  const filtered = allTypes.filter((t) => {
    const info = INDICATOR_INFO[t];
    const matchSearch = t.toLowerCase().includes(search.toLowerCase()) || info.description.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === 'All' || info.category === category;
    return matchSearch && matchCat;
  });

  const isActive = (type: IndicatorType) => activeIndicators.some((i) => i.type === type);

  const handleToggle = (type: IndicatorType) => {
    const existing = activeIndicators.find((i) => i.type === type);
    if (existing) {
      onRemove(existing.id);
    } else {
      const defaults = INDICATOR_DEFAULTS[type];
      onAdd({
        id: uuid(),
        type,
        params: { ...defaults.params },
        color: defaults.color,
        visible: true,
        overlay: defaults.overlay,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#131722] border border-[#2a2e3a] rounded-xl shadow-2xl w-[600px] max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1e2530]">
          <h2 className="text-[#d1d4dc] font-semibold text-base">Indicators</h2>
          <button onClick={onClose} className="text-[#787b86] hover:text-[#d1d4dc] transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-[#1e2530]">
          <div className="flex items-center gap-2 bg-[#1e2530] rounded-lg px-3 py-2">
            <Search size={14} className="text-[#787b86] shrink-0" />
            <input
              type="text"
              placeholder="Search indicators..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-sm text-[#d1d4dc] placeholder-[#787b86] outline-none w-full"
              autoFocus
            />
          </div>
        </div>

        {/* Category filter */}
        <div className="flex gap-1 px-5 py-2 border-b border-[#1e2530] overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                category === cat
                  ? 'bg-[#2196F3] text-white'
                  : 'bg-[#1e2530] text-[#787b86] hover:text-[#d1d4dc]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Indicator list */}
        <div className="overflow-y-auto flex-1">
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-[#787b86]">
              <Search size={32} className="mb-2 opacity-40" />
              <p className="text-sm">No indicators found</p>
            </div>
          )}
          {filtered.map((type) => {
            const info = INDICATOR_INFO[type];
            const active = isActive(type);
            const defaults = INDICATOR_DEFAULTS[type];
            return (
              <div
                key={type}
                className="flex items-center gap-4 px-5 py-3 border-b border-[#1e2530] hover:bg-[#1e2530] transition-colors group"
              >
                <div
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ background: defaults.color }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[#d1d4dc] text-sm font-medium">{type}</span>
                    <span className="text-[#787b86] text-xs bg-[#1e2530] group-hover:bg-[#131722] px-2 py-0.5 rounded-full">
                      {info.category}
                    </span>
                    {defaults.overlay && (
                      <span className="text-[#2196F3] text-xs">overlay</span>
                    )}
                  </div>
                  <p className="text-[#787b86] text-xs mt-0.5 truncate">{info.description}</p>
                </div>
                <button
                  onClick={() => handleToggle(type)}
                  className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all border ${
                    active
                      ? 'bg-[#2196F3] border-[#2196F3] text-white'
                      : 'border-[#434651] text-[#787b86] hover:border-[#2196F3] hover:text-[#2196F3]'
                  }`}
                >
                  {active ? <Check size={14} /> : <Plus size={14} />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Active indicators */}
        {activeIndicators.length > 0 && (
          <div className="border-t border-[#1e2530] px-5 py-3">
            <p className="text-[#787b86] text-xs mb-2">Active ({activeIndicators.length})</p>
            <div className="flex flex-wrap gap-1">
              {activeIndicators.map((ind) => (
                <div
                  key={ind.id}
                  className="flex items-center gap-1.5 bg-[#1e2530] rounded-full px-2 py-1 text-xs"
                >
                  <div className="w-2 h-2 rounded-full" style={{ background: ind.color }} />
                  <span className="text-[#d1d4dc]">{ind.type}</span>
                  <button
                    onClick={() => onRemove(ind.id)}
                    className="text-[#787b86] hover:text-[#ef5350] transition-colors ml-0.5"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
