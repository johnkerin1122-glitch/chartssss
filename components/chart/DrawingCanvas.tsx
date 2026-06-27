'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import type { IChartApi, ISeriesApi, SeriesType } from 'lightweight-charts';
import type { Drawing, DrawingTool, DrawingPoint } from './types';

interface DrawingCanvasProps {
  chart: IChartApi | null;
  series: ISeriesApi<SeriesType> | null;
  activeTool: DrawingTool;
  drawings: Drawing[];
  onDrawingsChange: (drawings: Drawing[]) => void;
  activeColor: string;
  lineWidth: number;
  activeStyle: 'solid' | 'dashed' | 'dotted';
  width: number;
  height: number;
}

function uuid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

interface PixelPoint {
  x: number;
  y: number;
}

export default function DrawingCanvas({
  chart,
  series,
  activeTool,
  drawings,
  onDrawingsChange,
  activeColor,
  lineWidth,
  activeStyle,
  width,
  height,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const currentPoints = useRef<PixelPoint[]>([]);
  const [hoverPoint, setHoverPoint] = useState<PixelPoint | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const priceToY = useCallback(
    (price: number): number => {
      if (!series) return 0;
      const coord = series.priceToCoordinate(price);
      return coord ?? 0;
    },
    [series]
  );

  const timeToX = useCallback(
    (time: number): number => {
      if (!chart) return 0;
      const coord = chart.timeScale().timeToCoordinate(time as any);
      return coord ?? 0;
    },
    [chart]
  );

  const yToPrice = useCallback(
    (y: number): number => {
      if (!series) return 0;
      const price = series.coordinateToPrice(y);
      return price ?? 0;
    },
    [series]
  );

  const xToTime = useCallback(
    (x: number): number => {
      if (!chart) return 0;
      const time = chart.timeScale().coordinateToTime(x);
      return (time as number) ?? 0;
    },
    [chart]
  );

  const drawingToPixels = useCallback(
    (drawing: Drawing): PixelPoint[] => {
      return drawing.points.map((p) => ({
        x: p.time !== undefined ? timeToX(p.time) : p.x,
        y: p.price !== undefined ? priceToY(p.price) : p.y,
      }));
    },
    [timeToX, priceToY]
  );

  const setLineStyle = (ctx: CanvasRenderingContext2D, style: string, lw: number) => {
    ctx.lineWidth = lw;
    if (style === 'dashed') ctx.setLineDash([8, 4]);
    else if (style === 'dotted') ctx.setLineDash([2, 4]);
    else ctx.setLineDash([]);
  };

  const renderDrawing = useCallback(
    (ctx: CanvasRenderingContext2D, drawing: Drawing, pixels: PixelPoint[]) => {
      if (pixels.length === 0) return;
      ctx.strokeStyle = drawing.color;
      ctx.fillStyle = drawing.color;
      setLineStyle(ctx, drawing.style ?? 'solid', drawing.lineWidth);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const [p0, p1] = pixels;

      switch (drawing.tool) {
        case 'line':
        case 'ray': {
          if (!p0 || !p1) break;
          ctx.beginPath();
          if (drawing.tool === 'ray') {
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) break;
            const extend = 10000;
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p0.x + (dx / len) * extend, p0.y + (dy / len) * extend);
          } else {
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
          }
          ctx.stroke();
          break;
        }
        case 'horizontalLine': {
          ctx.beginPath();
          ctx.moveTo(0, p0.y);
          ctx.lineTo(width, p0.y);
          ctx.stroke();
          break;
        }
        case 'verticalLine': {
          ctx.beginPath();
          ctx.moveTo(p0.x, 0);
          ctx.lineTo(p0.x, height);
          ctx.stroke();
          break;
        }
        case 'rectangle': {
          if (!p0 || !p1) break;
          const rx = Math.min(p0.x, p1.x);
          const ry = Math.min(p0.y, p1.y);
          const rw = Math.abs(p1.x - p0.x);
          const rh = Math.abs(p1.y - p0.y);
          ctx.globalAlpha = 0.15;
          ctx.fillRect(rx, ry, rw, rh);
          ctx.globalAlpha = 1;
          ctx.strokeRect(rx, ry, rw, rh);
          break;
        }
        case 'circle': {
          if (!p0 || !p1) break;
          const cx = (p0.x + p1.x) / 2;
          const cy = (p0.y + p1.y) / 2;
          const rx2 = Math.abs(p1.x - p0.x) / 2;
          const ry2 = Math.abs(p1.y - p0.y) / 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx2, ry2, 0, 0, Math.PI * 2);
          ctx.globalAlpha = 0.12;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.stroke();
          break;
        }
        case 'triangle': {
          if (pixels.length < 3) {
            if (p0 && p1) {
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
            break;
          }
          const [t0, t1, t2] = pixels;
          ctx.beginPath();
          ctx.moveTo(t0.x, t0.y);
          ctx.lineTo(t1.x, t1.y);
          ctx.lineTo(t2.x, t2.y);
          ctx.closePath();
          ctx.globalAlpha = 0.12;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.stroke();
          break;
        }
        case 'fibRetracement': {
          if (!p0 || !p1) break;
          const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
          const colors = ['#4CAF50', '#2196F3', '#FF9800', '#E91E63', '#9C27B0', '#00BCD4', '#F44336'];
          const priceRange = p1.y - p0.y;
          levels.forEach((level, idx) => {
            const y = p0.y + priceRange * level;
            ctx.strokeStyle = colors[idx] || drawing.color;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = colors[idx] || drawing.color;
            ctx.font = '11px Inter, sans-serif';
            ctx.fillText(`${(level * 100).toFixed(1)}%`, 8, y - 4);
          });
          ctx.strokeStyle = drawing.color;
          break;
        }
        case 'arrow': {
          if (!p0 || !p1) break;
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const angle = Math.atan2(dy, dx);
          const headLen = 12;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p1.x - headLen * Math.cos(angle - Math.PI / 6), p1.y - headLen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(p1.x - headLen * Math.cos(angle + Math.PI / 6), p1.y - headLen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'text': {
          if (!drawing.text) break;
          ctx.font = `${12 + drawing.lineWidth * 2}px Inter, sans-serif`;
          ctx.fillStyle = drawing.color;
          ctx.fillText(drawing.text, p0.x, p0.y);
          break;
        }
        case 'brush': {
          if (pixels.length < 2) break;
          ctx.beginPath();
          ctx.moveTo(pixels[0].x, pixels[0].y);
          for (let i = 1; i < pixels.length; i++) {
            ctx.lineTo(pixels[i].x, pixels[i].y);
          }
          ctx.stroke();
          break;
        }
        case 'ruler': {
          if (!p0 || !p1) break;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          const dist = Math.sqrt((p1.x - p0.x) ** 2 + (p1.y - p0.y) ** 2);
          ctx.font = '11px Inter, sans-serif';
          ctx.fillStyle = drawing.color;
          ctx.fillText(`${dist.toFixed(1)}px`, (p0.x + p1.x) / 2 + 4, (p0.y + p1.y) / 2 - 4);
          break;
        }
        default:
          break;
      }

      if (drawing.id === selectedId) {
        pixels.forEach((pt) => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#fff';
          ctx.fill();
          ctx.strokeStyle = drawing.color;
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      }
    },
    [width, height, selectedId]
  );

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    for (const drawing of drawings) {
      const pixels = drawingToPixels(drawing);
      renderDrawing(ctx, drawing, pixels);
    }

    if (isDrawing.current && currentPoints.current.length > 0 && hoverPoint && activeTool !== 'cursor' && activeTool !== 'eraser') {
      const previewColor = activeColor;
      ctx.strokeStyle = previewColor;
      ctx.globalAlpha = 0.7;
      setLineStyle(ctx, activeStyle, lineWidth);
      ctx.lineCap = 'round';

      const pts = [...currentPoints.current, hoverPoint];
      const mockDrawing: Drawing = {
        id: 'preview',
        tool: activeTool,
        points: pts.map((p) => ({ x: p.x, y: p.y })),
        color: activeColor,
        lineWidth,
        style: activeStyle,
      };
      renderDrawing(ctx, mockDrawing, pts);
      ctx.globalAlpha = 1;
    }
  }, [drawings, drawingToPixels, renderDrawing, hoverPoint, activeTool, activeColor, lineWidth, activeStyle, width, height]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  useEffect(() => {
    if (!chart) return;
    const handler = () => { redraw(); };
    chart.timeScale().subscribeVisibleTimeRangeChange(handler);
    return () => { chart.timeScale().unsubscribeVisibleTimeRangeChange(handler); };
  }, [chart, redraw]);

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>): PixelPoint => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const isPassive = activeTool === 'cursor' || activeTool === 'crosshair';

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPassive) return;
    if (activeTool === 'eraser') {
      const pt = getCanvasPoint(e);
      const newDrawings = drawings.filter((d) => {
        const pixels = drawingToPixels(d);
        return !pixels.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 15);
      });
      onDrawingsChange(newDrawings);
      return;
    }

    const pt = getCanvasPoint(e);
    if (activeTool === 'triangle' && isDrawing.current && currentPoints.current.length === 2) {
      const allPts = [...currentPoints.current, pt];
      const dp: DrawingPoint[] = allPts.map((p) => ({
        x: p.x,
        y: p.y,
        time: xToTime(p.x) || undefined,
        price: yToPrice(p.y) || undefined,
      }));
      const newDrawing: Drawing = { id: uuid(), tool: activeTool, points: dp, color: activeColor, lineWidth, style: activeStyle };
      onDrawingsChange([...drawings, newDrawing]);
      isDrawing.current = false;
      currentPoints.current = [];
      return;
    }

    if (activeTool === 'text') {
      const label = window.prompt('Enter text:');
      if (!label) return;
      const dp: DrawingPoint = { x: pt.x, y: pt.y, time: xToTime(pt.x), price: yToPrice(pt.y) };
      const newDrawing: Drawing = { id: uuid(), tool: 'text', points: [dp], color: activeColor, lineWidth, style: activeStyle, text: label };
      onDrawingsChange([...drawings, newDrawing]);
      return;
    }

    isDrawing.current = true;
    currentPoints.current = [pt];
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    setHoverPoint(pt);

    if (!isDrawing.current) return;
    if (activeTool === 'brush') {
      currentPoints.current = [...currentPoints.current, pt];
    }
    redraw();
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const pt = getCanvasPoint(e);

    const needsSecondPoint = !['horizontalLine', 'verticalLine', 'brush', 'triangle'].includes(activeTool);
    if (needsSecondPoint && currentPoints.current.length === 1) {
      currentPoints.current = [...currentPoints.current, pt];
    }

    if (activeTool === 'triangle') {
      currentPoints.current = [...currentPoints.current, pt];
      redraw();
      return;
    }

    const finalPts = activeTool === 'brush'
      ? [...currentPoints.current, pt]
      : currentPoints.current.length === 1 ? [currentPoints.current[0], pt] : currentPoints.current;

    const dp: DrawingPoint[] = finalPts.map((p) => ({
      x: p.x,
      y: p.y,
      time: xToTime(p.x) || undefined,
      price: yToPrice(p.y) || undefined,
    }));

    const newDrawing: Drawing = { id: uuid(), tool: activeTool, points: dp, color: activeColor, lineWidth, style: activeStyle };
    onDrawingsChange([...drawings, newDrawing]);
    isDrawing.current = false;
    currentPoints.current = [];
  };

  const handleMouseLeave = () => {
    setHoverPoint(null);
    if (isDrawing.current && activeTool !== 'triangle' && activeTool !== 'brush') {
      isDrawing.current = false;
      currentPoints.current = [];
    }
  };

  const getCursor = () => {
    if (activeTool === 'cursor') return 'default';
    if (activeTool === 'crosshair') return 'crosshair';
    if (activeTool === 'eraser') return 'cell';
    if (activeTool === 'text') return 'text';
    return 'crosshair';
  };

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        cursor: getCursor(),
        pointerEvents: isPassive ? 'none' : 'auto',
        zIndex: 10,
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    />
  );
}
