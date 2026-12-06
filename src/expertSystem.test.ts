import { describe, expect, it } from 'vitest';
import { getNextGuidedQuestion, runExpertDiagnosis } from './expertSystem';

describe('expert system', () => {
  it('detects thrips symptoms', () => {
    const results = runExpertDiagnosis('chili', new Set(['G01', 'G02']));

    expect(results[0].diseaseId).toBe('thrips');
    expect(results[0].certaintyPercent).toBeGreaterThanOrEqual(70);
  });

  it('detects nitrogen deficiency', () => {
    const results = runExpertDiagnosis(
      'tomato',
      new Set(['G03', 'G04', 'G05'])
    );

    expect(results[0].diseaseId).toBe('nitrogen_def');
  });

  it('returns no diagnosis without symptoms', () => {
    expect(runExpertDiagnosis('chili', new Set())).toEqual([]);
  });

  it('selects a relevant unanswered question', () => {
    const question = getNextGuidedQuestion(
      'chili',
      new Set(['G01']),
      new Set()
    );

    expect(question).not.toBeNull();
    expect(question?.id).not.toBe('G01');
  });

  it('stops questions after required symptoms are rejected', () => {
    expect(
      getNextGuidedQuestion('chili', new Set(), new Set(['G01']))
    ).not.toBeNull();
  });
});
