export const OTHER_PUNE_LOCALITY = '__OTHER_PUNE_AREA__';

export const PUNE_LOCALITIES: readonly string[] = [
  'Koregaon Park',
  'Baner',
  'Viman Nagar',
  'Kothrud',
  'FC Road / Deccan',
  'Aundh',
  'Kalyani Nagar',
  'Wakad',
  'Hinjewadi',
  'Magarpatta / Hadapsar',
  'Camp / Bund Garden',
  'Bavdhan'
];

export const isPresetPuneLocality = (value?: string | null): boolean => {
  if (!value) return false;
  return PUNE_LOCALITIES.includes(value.trim());
};

/**
 * Splits a saved locality string into dropdown value + custom input text.
 * If the value is non-empty and not in the preset list (and not a generic fallback like 'Pune' or 'Other'),
 * selects OTHER_PUNE_LOCALITY and populates customArea with that saved locality.
 */
export const splitPuneLocality = (
  savedArea?: string | null,
  defaultPreset: string = 'Koregaon Park'
): { selectedArea: string; customArea: string } => {
  const trimmed = (savedArea || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'pune') {
    return { selectedArea: defaultPreset, customArea: '' };
  }
  if (trimmed.toLowerCase() === 'other' || trimmed === OTHER_PUNE_LOCALITY) {
    return { selectedArea: OTHER_PUNE_LOCALITY, customArea: '' };
  }
  const exactPreset = PUNE_LOCALITIES.find(a => a.toLowerCase() === trimmed.toLowerCase());
  if (exactPreset) {
    return { selectedArea: exactPreset, customArea: '' };
  }
  return { selectedArea: OTHER_PUNE_LOCALITY, customArea: trimmed };
};

export const resolvePuneLocality = (
  selectedArea: string,
  customArea: string,
  fallback: string = 'Pune'
): string => {
  if (selectedArea === OTHER_PUNE_LOCALITY) {
    return customArea.trim();
  }
  return selectedArea.trim() || fallback;
};
