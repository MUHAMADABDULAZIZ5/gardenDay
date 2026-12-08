import { describe, expect, it } from 'vitest';
import { PlotState } from './types';
import { resetPlotAfterHarvest } from './plotSystem';

describe('plot cycle', () => {
  it('returns a harvested plot to untilled soil for the next crop', () => {
    const plot: PlotState = {
      id: 0,
      x: 0,
      z: 0,
      tilled: true,
      watered: true,
      crop: 'tomato',
      stage: 2,
      daysGrown: 3,
      disease: 'healthy',
      nitrogenLevel: 70,
      humidity: 55,
      qualityGrade: 'A',
      loupeChecked: true,
      soilChecked: true,
    };

    resetPlotAfterHarvest(plot);

    expect(plot.tilled).toBe(false);
    expect(plot.crop).toBeNull();
    expect(plot.stage).toBe(0);
    expect(plot.daysGrown).toBe(0);
    expect(plot.disease).toBe('healthy');
  });
});
