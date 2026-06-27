export type DrawingTool =
  | 'cursor'
  | 'crosshair'
  | 'line'
  | 'ray'
  | 'horizontalLine'
  | 'verticalLine'
  | 'rectangle'
  | 'circle'
  | 'triangle'
  | 'fibRetracement'
  | 'text'
  | 'arrow'
  | 'brush'
  | 'eraser'
  | 'ruler'
  | 'magnet';

export interface DrawingPoint {
  x: number;
  y: number;
  price?: number;
  time?: number;
}

export interface Drawing {
  id: string;
  tool: DrawingTool;
  points: DrawingPoint[];
  color: string;
  lineWidth: number;
  text?: string;
  style?: 'solid' | 'dashed' | 'dotted';
  fillOpacity?: number;
}

export interface ChartSettings {
  symbol: string;
  timeframe: string;
  theme: 'dark' | 'light';
}
