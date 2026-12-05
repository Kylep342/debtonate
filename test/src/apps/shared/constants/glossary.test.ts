import { describe, expect, it } from 'vitest';
import {
  GLOSSARY_ENTRIES,
  filterGlossary,
  parseGlossaryText,
  stripGlossaryMarkup,
} from '@/apps/shared/constants/glossary';

describe('Financial Glossary & Filter Utility', () => {
  it('contains comprehensive glossary definitions', () => {
    expect(GLOSSARY_ENTRIES.length).toBeGreaterThanOrEqual(20);

    GLOSSARY_ENTRIES.forEach((entry) => {
      expect(entry.id).toBeTruthy();
      expect(entry.title).toBeTruthy();
      expect(entry.definition).toBeTruthy();
      expect(['debt', 'investing', 'shared']).toContain(entry.category);
    });
  });

  it('filters by category accurately', () => {
    const debtEntries = filterGlossary(GLOSSARY_ENTRIES, '', 'debt');
    expect(debtEntries.length).toBeGreaterThan(0);
    debtEntries.forEach((entry) => expect(entry.category).toBe('debt'));

    const investingEntries = filterGlossary(GLOSSARY_ENTRIES, '', 'investing');
    expect(investingEntries.length).toBeGreaterThan(0);
    investingEntries.forEach((entry) => expect(entry.category).toBe('investing'));

    const allEntries = filterGlossary(GLOSSARY_ENTRIES, '', 'all');
    expect(allEntries.length).toBe(GLOSSARY_ENTRIES.length);
  });

  it('filters by search query case-insensitively across title, definition, and tips', () => {
    const snowballs = filterGlossary(GLOSSARY_ENTRIES, 'snowball');
    expect(snowballs.length).toBeGreaterThanOrEqual(1);
    expect(snowballs[0].title).toContain('Snowball');

    const formulaMatches = filterGlossary(GLOSSARY_ENTRIES, 'Annual Limit ÷ 12');
    expect(formulaMatches.length).toBeGreaterThanOrEqual(1);
    expect(formulaMatches[0].title).toBe('Max Monthly Contribution');

    const tipMatches = filterGlossary(GLOSSARY_ENTRIES, 'psychological');
    expect(tipMatches.length).toBeGreaterThanOrEqual(1);
  });

  it('combines category filter and search query', () => {
    const debtInterest = filterGlossary(GLOSSARY_ENTRIES, 'interest', 'debt');
    expect(debtInterest.length).toBeGreaterThanOrEqual(1);
    debtInterest.forEach((entry) => expect(entry.category).toBe('debt'));

    const noMatches = filterGlossary(GLOSSARY_ENTRIES, 'snowball', 'investing');
    expect(noMatches.length).toBe(0);
  });

  it('returns empty array when search query matches nothing', () => {
    const results = filterGlossary(GLOSSARY_ENTRIES, 'xyz_random_nonexistent_term_123');
    expect(results).toStrictEqual([]);
  });

  it('includes newly added advanced metrics and graph concepts', () => {
    const expectedIds = [
      'crossoverPoint',
      'safeWithdrawalRate',
      'steadyStateWithdrawal',
      'escapeVelocity',
      'longevityEnvelope',
      'yieldVsDrawdown',
      'passiveIncome',
      'cumulativeInterest',
      'effectiveInterestRate',
      'effectiveGrowthRate',
      'paymentWorthAtPayoff',
      'percentPaymentPrincipal',
      'paymentRounding',
      'retirementTaxRate',
      'growthEfficiencyRatio',
    ];

    expectedIds.forEach((id) => {
      const match = GLOSSARY_ENTRIES.find((entry) => entry.id === id);
      expect(match, `Missing glossary entry for ${id}`).toBeDefined();
      expect(match?.definition).toBeTruthy();
    });

    // Check specific searches
    expect(filterGlossary(GLOSSARY_ENTRIES, 'crossover').some(e => e.id === 'crossoverPoint')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'Trinity Study').some(e => e.id === 'safeWithdrawalRate')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'escape velocity').some(e => e.id === 'escapeVelocity')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'bear market').some(e => e.id === 'longevityEnvelope')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'steady-state').some(e => e.id === 'steadyStateWithdrawal')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'yield').some(e => e.id === 'yieldVsDrawdown')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'Financial Independence').some(e => e.id === 'passiveIncome')).toBe(true);
    expect(filterGlossary(GLOSSARY_ENTRIES, 'cumulative interest').some(e => e.id === 'cumulativeInterest')).toBe(true);
  });

  it('validates all inline cross-references resolve to existing entries and parses/strips markup cleanly', () => {
    const validIds = new Set(GLOSSARY_ENTRIES.map((entry) => entry.id));
    const refRegex = /\[\[([a-zA-Z0-9_-]+)(?:\|([^\]]+))?\]\]/g;
    let totalRefs = 0;

    GLOSSARY_ENTRIES.forEach((entry) => {
      [entry.definition, entry.strategyTip || ''].forEach((field) => {
        let match: RegExpExecArray | null = refRegex.exec(field);
        while (match !== null) {
          const targetId = match[1];
          expect(validIds.has(targetId), `Broken reference [[${targetId}]] in ${entry.id}`).toBe(true);
          expect(targetId, `Self-reference [[${targetId}]] in ${entry.id}`).not.toBe(entry.id);
          totalRefs += 1;
          match = refRegex.exec(field);
        }
        refRegex.lastIndex = 0;
      });
    });

    expect(totalRefs).toBeGreaterThan(20);

    // parseGlossaryText resolves both labeled and default-title references, and degrades unknown IDs to plain text
    const segments = parseGlossaryText('Compare [[effectiveApr]] and [[avalanche|Avalanche]] with [[missingId|Fallback]].');
    expect(segments).toStrictEqual([
      { text: 'Compare ' },
      { text: 'Effective APR (Weighted Portfolio APR)', targetId: 'effectiveApr' },
      { text: ' and ' },
      { text: 'Avalanche', targetId: 'avalanche' },
      { text: ' with ' },
      { text: 'Fallback' },
      { text: '.' },
    ]);

    expect(stripGlossaryMarkup('See [[purchasingPower|CYM]] mode.')).toBe('See CYM mode.');
    expect(parseGlossaryText('')).toStrictEqual([]);
  });
});
