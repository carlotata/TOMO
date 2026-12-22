// Named kitchen sprites for each answer mode. Online uses Nib (the Tomo
// mascot) and Offline uses Pom (the pumpkin chef running the on-device Tomo
// Model).

export const CHARACTERS = {
  online: {
    id: 'online',
    name: 'Nib',
    modelLabel: 'Tomo Cloud',
    description: 'Nib is the Tomo kitchen sprite for Online mode.',
  },
  offline: {
    id: 'offline',
    name: 'Pom',
    modelLabel: 'Tomo Model',
    description: 'Pom is the Tomo pumpkin chef for Offline mode on this device.',
  },
};

export function nibCharacter(variant) {
  if (variant === 'offline' || variant === 'full' || variant === 'balanced' || variant === 'lite') {
    return CHARACTERS.offline;
  }
  return CHARACTERS.online;
}

export function nibVariantFor(prefs) {
  return prefs?.chatEngine === 'offline' ? 'offline' : 'online';
}
