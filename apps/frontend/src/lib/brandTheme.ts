export interface BrandStudioSettings {
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  tone: string;
  forbiddenWords: string[];
}

export const DEFAULT_BRAND_SETTINGS: BrandStudioSettings = {
  brandName: 'Mon Studio',
  primaryColor: '#18181b',
  secondaryColor: '#3f3f46',
  fontFamily: 'Plus Jakarta Sans',
  tone: 'Précis, direct, percutant et orienté vers la valeur concrète apportée au créateur.',
  forbiddenWords: []
};

const STORAGE_KEY = 'cf_brand_studio';

export function loadBrandSettings(): BrandStudioSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_BRAND_SETTINGS,
      ...parsed,
      forbiddenWords: Array.isArray(parsed.forbiddenWords) ? parsed.forbiddenWords : []
    };
  } catch {
    return DEFAULT_BRAND_SETTINGS;
  }
}

export function saveBrandSettings(settings: BrandStudioSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error(e);
  }
  applyBrandTheme(settings);
}

export function applyBrandTheme(settings: BrandStudioSettings): void {
  const root = document.documentElement;
  root.style.setProperty('--studio-accent', settings.primaryColor || DEFAULT_BRAND_SETTINGS.primaryColor);
  root.style.setProperty('--studio-secondary', settings.secondaryColor || DEFAULT_BRAND_SETTINGS.secondaryColor);
  root.style.setProperty('--studio-font', `'${settings.fontFamily || 'Plus Jakarta Sans'}', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`);
}
