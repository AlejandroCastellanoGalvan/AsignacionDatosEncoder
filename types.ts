
export interface Player {
  id: string;
  name: string;
  isPresent: boolean;
  seriesCount: number;
}

export interface TeamSession {
  id: string;
  teamName: string;
  players: Player[];
  targetStartTime?: string; // HH:mm
  targetEndTime?: string;   // HH:mm
  validation?: {
    expectedSeries: number;
    actualSeries: number;
    excessSeries: number; // Nuevo: Series que sobran en este horario
    startTime?: string;
    endTime?: string;
    status: 'ok' | 'warning' | 'error';
    timeDeviation?: boolean;
  };
}

export interface Rack {
  id: number;
  sessions: TeamSession[];
  fileName?: string;
  data?: string;
  actualSeriesCount?: number;
}

export enum AppStatus {
  CONFIG = 'CONFIG',
  PROCESSING = 'PROCESSING',
  RESULTS = 'RESULTS'
}
