'use client';

import { MousePointer2, Crosshair, Minus, TrendingUp, AlignLeft, AlignCenter, Square, Circle, Triangle, GitBranch, Type, ArrowRight, PenLine, Eraser, Ruler, Magnet, ChevronDown } from 'lucide-react';
import type { DrawingTool } from './types';

interface ToolItem {
  tool: DrawingTool;
  icon: React.ReactNode;
  label: string;
}

const TOOLS: ToolItem[] = [
  { tool: 'cursor', icon: <MousePointer2 size={16} />, label: 'Cursor' },
  { tool: 'crosshair', icon: <Crosshair size={16} />, label: 'Crosshair' },
  { tool: 'line', icon: <Minus size={16} className="rotate-45" />, label: 'Trend Line' },
  { tool: 'ray', icon: <TrendingUp size={16} />, label: 'Ray' },
  { tool: 'horizontalLine', icon: <AlignLeft size={16} />, label: 'Horizontal Line' },
  { tool: 'verticalLine', icon: <AlignCenter size={16} />, label: 'Vertical Line' },
  { tool: 'fibRetracement', icon: <GitBranch size={16} />, label: 'Fibonacci Retracement' },
  { tool: 'rectangle', icon: <Square size={16} />, label: 'Rectangle' },
  { tool: 'circle', icon: <Circle size={16} />, label: 'Circle / Ellipse' },
  { tool: 'triangle', icon: <Triangle size={16} />, label: 'Triangle' },
  { tool: 'arrow', icon: <ArrowRight size={16} />, label: 'Arrow' },
  { tool: 'brush', icon: <PenLine size={16} />, label: 'Brush' },
  { tool: 'text', icon: <Type size={16} />, label: 'Text' },
  { tool: 'ruler', icon: <Ruler size={16} />, label: 'Ruler' },
  { tool: 'eraser', icon: <Eraser size={16} />, label: 'Eraser' },
  { tool: 'magnet', icon: <Magnet size={16} />, label: 'Magnet' },
];

const COLORS = [
  '#ef5350', '#26a69a', '#2196F3', '#FF9800', '#9C27B0',
  '#E91E63', '#00BCD4', '#FFEB3B', '#fff', '#4CAF50',
];

interface DrawingToolbarProps {
  activeTool: DrawingTool;
  onToolChange: (tool: DrawingTool) => void;
  activeColor: string;
  onColorChange: (color: string) => void;
  lineWidth: number;
  onLineWidthChange: (w: number) => void;
  activeStyle: 'solid' | 'dashed' | 'dotted';
  onStyleChange: (s: 'solid' | 'dashed' | 'dotted') => void;
  onClearAll: () => void;
}

export default function DrawingToolbar({
  activeTool,
  onToolChange,
  activeColor,
  onColorChange,
  lineWidth,
  onLineWidthChange,
  activeStyle,
  onStyleChange,
  onClearAll,
}: DrawingToolbarProps) {
  return (
    <div className="flex flex-col items-center bg-[#131722] border-r border-[#1e2530] py-2 gap-0.5 z-20 w-11 shrink-0">
      {TOOLS.map(({ tool, icon, label }) => (
        <button
          key={tool}
          title={label}
          onClick={() => onToolChange(tool)}
          className={`w-8 h-8 flex items-center justify-center rounded transition-all duration-150 ${
            activeTool === tool
              ? 'bg-[#2a2e3a] text-[#2196F3]'
              : 'text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#1e2530]'
          }`}
        >
          {icon}
        </button>
      ))}

      <div className="w-8 h-px bg-[#1e2530] my-1" />

      {/* Color picker */}
      <div className="relative group">
        <button
          title="Drawing color"
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#1e2530]"
        >
          <div
            className="w-4 h-4 rounded-sm border border-[#434651]"
            style={{ background: activeColor }}
          />
        </button>
        <div className="absolute left-full ml-1 top-0 bg-[#1e2530] border border-[#2a2e3a] rounded p-2 hidden group-hover:flex flex-col gap-1 z-50 shadow-xl">
          <div className="grid grid-cols-5 gap-1 w-[100px]">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => onColorChange(c)}
                className={`w-4 h-4 rounded-sm border transition-all ${
                  activeColor === c ? 'border-white scale-110' : 'border-transparent hover:border-white'
                }`}
                style={{ background: c }}
                title={c}
              />
            ))}
          </div>
          <input
            type="color"
            value={activeColor}
            onChange={(e) => onColorChange(e.target.value)}
            className="w-full h-6 rounded cursor-pointer bg-transparent border-0 p-0 mt-1"
            title="Custom color"
          />
        </div>
      </div>

      {/* Line width */}
      <div className="relative group">
        <button
          title="Line width"
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#1e2530] text-[#787b86]"
        >
          <div className="flex flex-col gap-0.5 items-center">
            <div className="w-4 bg-[#787b86]" style={{ height: `${lineWidth}px` }} />
          </div>
        </button>
        <div className="absolute left-full ml-1 top-0 bg-[#1e2530] border border-[#2a2e3a] rounded p-3 hidden group-hover:flex flex-col gap-2 z-50 shadow-xl w-32">
          <p className="text-[#787b86] text-xs">Line Width</p>
          {[1, 2, 3, 4].map((w) => (
            <button
              key={w}
              onClick={() => onLineWidthChange(w)}
              className={`flex items-center gap-2 rounded p-1 hover:bg-[#2a2e3a] ${lineWidth === w ? 'bg-[#2a2e3a]' : ''}`}
            >
              <div className="w-16 bg-[#d1d4dc]" style={{ height: `${w}px` }} />
              <span className="text-[#787b86] text-xs">{w}px</span>
            </button>
          ))}
        </div>
      </div>

      {/* Line style */}
      <div className="relative group">
        <button
          title="Line style"
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#1e2530] text-[#787b86]"
        >
          <ChevronDown size={12} />
        </button>
        <div className="absolute left-full ml-1 top-0 bg-[#1e2530] border border-[#2a2e3a] rounded p-2 hidden group-hover:flex flex-col gap-1 z-50 shadow-xl w-28">
          {(['solid', 'dashed', 'dotted'] as const).map((s) => (
            <button
              key={s}
              onClick={() => onStyleChange(s)}
              className={`flex items-center gap-2 rounded p-1 hover:bg-[#2a2e3a] ${activeStyle === s ? 'bg-[#2a2e3a]' : ''}`}
            >
              <svg width="40" height="8">
                <line
                  x1="0" y1="4" x2="40" y2="4"
                  stroke="#d1d4dc"
                  strokeWidth="2"
                  strokeDasharray={s === 'dashed' ? '8,4' : s === 'dotted' ? '2,4' : 'none'}
                />
              </svg>
              <span className="text-[#787b86] text-xs capitalize">{s}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="w-8 h-px bg-[#1e2530] my-1" />

      <button
        title="Clear all drawings"
        onClick={onClearAll}
        className="w-8 h-8 flex items-center justify-center rounded text-[#787b86] hover:text-[#ef5350] hover:bg-[#1e2530] text-xs font-bold transition-all"
      >
        <Eraser size={14} />
      </button>
    </div>
  );
}
