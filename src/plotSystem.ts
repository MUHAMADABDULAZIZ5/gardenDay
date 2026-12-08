import { PlotState } from './types';

export function resetPlotAfterHarvest(plot: PlotState): void {
  plot.crop = null;
  plot.stage = 0;
  plot.daysGrown = 0;
  plot.disease = 'healthy';
  plot.tilled = false;
  plot.loupeChecked = false;
  plot.soilChecked = false;
}
