// Country list for onboarding and settings. The country tunes meal ideas and
// cooking style in the Tomo prompt. Names come from Intl.DisplayNames when the
// browser supports it, otherwise from this small map.

const CODES = [
  'AR', 'AU', 'AT', 'BD', 'BE', 'BR', 'BG', 'KH', 'CM', 'CA', 'CL', 'CN', 'CO',
  'CR', 'HR', 'CZ', 'DK', 'EG', 'ET', 'PH', 'FI', 'FR', 'DE', 'GH', 'GR', 'HK',
  'HU', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IL', 'IT', 'CI', 'JP', 'JO', 'KE', 'KW',
  'LA', 'LB', 'MY', 'MX', 'MA', 'MM', 'NP', 'NL', 'NZ', 'NG', 'NO', 'PK', 'PE',
  'PL', 'PT', 'QA', 'RO', 'RU', 'SA', 'SG', 'SK', 'ZA', 'KR', 'ES', 'LK', 'SE',
  'CH', 'TW', 'TZ', 'TH', 'TR', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'VE', 'VN',
  'ZW',
];

const FALLBACK = {
  AR: 'Argentina', AU: 'Australia', AT: 'Austria', BD: 'Bangladesh',
  BE: 'Belgium', BR: 'Brazil', BG: 'Bulgaria', KH: 'Cambodia',
  CM: 'Cameroon', CA: 'Canada', CL: 'Chile', CN: 'China', CO: 'Colombia',
  CR: 'Costa Rica', HR: 'Croatia', CZ: 'Czechia', DK: 'Denmark',
  EG: 'Egypt', ET: 'Ethiopia', PH: 'Philippines', FI: 'Finland',
  FR: 'France', DE: 'Germany', GH: 'Ghana', GR: 'Greece',
  HK: 'Hong Kong', HU: 'Hungary', IN: 'India', ID: 'Indonesia', IR: 'Iran',
  IQ: 'Iraq', IE: 'Ireland', IL: 'Israel', IT: 'Italy',
  CI: "Côte d'Ivoire", JP: 'Japan', JO: 'Jordan', KE: 'Kenya', KW: 'Kuwait',
  LA: 'Laos', LB: 'Lebanon', MY: 'Malaysia', MX: 'Mexico', MA: 'Morocco',
  MM: 'Myanmar', NP: 'Nepal', NL: 'Netherlands', NZ: 'New Zealand',
  NG: 'Nigeria', NO: 'Norway', PK: 'Pakistan', PE: 'Peru', PL: 'Poland',
  PT: 'Portugal', QA: 'Qatar', RO: 'Romania', RU: 'Russia', SA: 'Saudi Arabia',
  SG: 'Singapore', SK: 'Slovakia', ZA: 'South Africa', KR: 'South Korea',
  ES: 'Spain', LK: 'Sri Lanka', SE: 'Sweden', CH: 'Switzerland', TW: 'Taiwan',
  TZ: 'Tanzania', TH: 'Thailand', TR: 'Türkiye', UG: 'Uganda', UA: 'Ukraine',
  AE: 'United Arab Emirates', GB: 'United Kingdom', US: 'United States',
  UY: 'Uruguay', VE: 'Venezuela', VN: 'Vietnam', ZW: 'Zimbabwe',
};

let displayNames = null;
try {
  displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  displayNames = null;
}

export const COUNTRIES = CODES.map((code) => {
  let name = '';
  try {
    name = displayNames?.of(code) || '';
  } catch {
    name = '';
  }
  if (!name || name === code) name = FALLBACK[code] || code;
  return { code, name };
}).sort((a, b) => a.name.localeCompare(b.name));

export function guessCountry() {
  try {
    const region = new Intl.Locale(navigator.language || '').region;
    if (region) {
      const match = COUNTRIES.find((item) => item.code === region);
      if (match) return match.name;
    }
  } catch {
    // Older browsers without Intl.Locale.
  }
  return '';
}
