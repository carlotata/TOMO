// Named kitchen sprites for each answer mode. Online uses Nib (the Tomo
// mascot), Offline Lite uses Pip, Offline Balanced uses Pod and Offline Full
// uses Pom. The names travel with the model tier so chat labels, avatars and
// prompts stay in step.

export const CHARACTERS = {
  online: {
    id: 'online',
    name: 'Nib',
    modelLabel: 'Tomo Cloud',
    description: 'Nib is the Tomo kitchen sprite for Online mode.',
  },
  lite: {
    id: 'lite',
    name: 'Pip',
    modelLabel: 'Tomo Model · Lite',
    description: 'Pip is the small and quick Offline Lite sprite.',
  },
  balanced: {
    id: 'balanced',
    name: 'Pod',
    modelLabel: 'Tomo Model · Balanced',
    description: 'Pod runs the Balanced offline model for practical speed and cooking quality.',
  },
  full: {
    id: 'full',
    name: 'Pom',
    modelLabel: 'Tomo Model · Full',
    description: 'Pom is the fuller Offline Full sprite.',
  },
};

export function nibCharacter(variant) {
  return CHARACTERS[variant] || CHARACTERS.online;
}

export function offlineVariantForTier(tier) {
  if (tier === 'full') return 'full';
  if (tier === 'balanced') return 'balanced';
  return 'lite';
}

export function nibVariantFor(prefs) {
  return prefs?.chatEngine === 'offline'
    ? offlineVariantForTier(prefs.modelTier)
    : 'online';
}
