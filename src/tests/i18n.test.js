import { describe, expect, it } from 'vitest';
import { getLanguageMeta, SUPPORTED_LANGUAGES } from '../i18n/languages';
import { getTranslations } from '../i18n/translations';

describe('multilingual i18n configuration', () => {
  it('provides 10 supported Indian languages with complete localized copy and voice prompts', () => {
    expect(SUPPORTED_LANGUAGES.length).toBe(10);
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(lang.code).toBeTruthy();
      expect(lang.prompts.length).toBeGreaterThanOrEqual(2);
      const t = getTranslations(lang.code);
      expect(t.nav.dashboard).toBeTruthy();
      expect(t.dashboard.greetingMorning).toBeTruthy();
      expect(t.dashboard.businessPerformance).toBeTruthy();
      expect(t.voice.startRecording).toBeTruthy();
      expect(t.voice.recordingActive).toBeTruthy();
      expect(t.voice.processing).toBeTruthy();
      expect(t.review.confirmSave).toBeTruthy();
      expect(t.budget.totalBudget).toBeTruthy();
    }
  });

  it('falls back safely to English for unknown language codes', () => {
    expect(getLanguageMeta('unknown').code).toBe('en-IN');
    expect(getTranslations('unknown').nav.dashboard).toBe('Dashboard');
  });
});
