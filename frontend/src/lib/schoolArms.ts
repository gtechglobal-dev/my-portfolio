import { normalizeSchoolLogos } from './schoolLogos';

export interface SchoolArm {
  id: string;
  level: string;
  name: string;
  logos: string[];
  logo?: string;
}

export const MAX_SCHOOL_ARMS = 12;
export const SCHOOL_ARM_LEVELS = [
  'Creche',
  'Pre-Nursery',
  'Nursery',
  'Primary',
  'Junior Secondary',
  'Senior Secondary',
  'Secondary',
  'Vocational',
];

function makeArmId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return `arm_${cryptoApi.randomUUID()}`;
  return `arm_${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createSchoolArm(level = '', logos: string[] = []): SchoolArm {
  const cleanLogos = normalizeSchoolLogos(logos).slice(0, 1);
  return { id: makeArmId(), level, name: '', logos: cleanLogos, logo: cleanLogos[0] || '' };
}

export function normalizeSchoolArms(source: unknown): SchoolArm[] {
  const values = Array.isArray(source) ? source : [];
  const seenIds = new Set<string>();
  const arms: SchoolArm[] = [];
  for (const raw of values) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const level = String(item.level || '').replace(/\s+/g, ' ').trim();
    const name = String(item.name || '').replace(/\s+/g, ' ').trim();
    const logos = normalizeSchoolLogos(item.logos, item.logo);
    if (!level && !name && !logos.length) continue;
    let id = String(item.id || '').trim();
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || seenIds.has(id)) {
      do { id = makeArmId(); } while (seenIds.has(id));
    }
    seenIds.add(id);
    arms.push({ id, level, name, logos, logo: logos[0] || '' });
  }
  return arms.slice(0, MAX_SCHOOL_ARMS);
}

export function validateSchoolArms(
  arms: SchoolArm[],
  schoolName: string,
  logoPool: string[],
): { general?: string; byId: Record<string, string> } {
  const byId: Record<string, string> = {};
  if (arms.length > MAX_SCHOOL_ARMS) return { general: `Add up to ${MAX_SCHOOL_ARMS} school arms.`, byId };
  const seenNames = new Set<string>();
  const normalizedSchoolName = String(schoolName || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const allowedLogos = new Set(logoPool);
  for (const arm of arms) {
    let error = '';
    if (!arm.level.trim()) error = 'Enter a level for every school arm.';
    else if (!arm.name.trim()) error = 'Enter a name for every school arm.';
    else {
      const nameKey = arm.name.trim().toLowerCase();
      if (nameKey === normalizedSchoolName) error = 'Use a name different from the school name for each school arm.';
      else if (seenNames.has(nameKey)) error = 'Use a different name for each school arm.';
      else {
        seenNames.add(nameKey);
        if (!arm.logos.length) error = `Select at least one logo for the ${arm.name} arm.`;
        else if (arm.logos.some((logo) => !allowedLogos.has(logo))) {
          error = `Choose logos for the ${arm.name} arm from this school's uploaded logos.`;
        }
      }
    }
    if (error) byId[arm.id] = error;
  }
  return { byId };
}

export function toggleArmLogo(arm: SchoolArm, logo: string, pool: string[]): SchoolArm {
  const selected = new Set(arm.logos);
  if (selected.has(logo)) selected.delete(logo);
  else selected.add(logo);
  const logos = pool.filter((item) => selected.has(item));
  return { ...arm, logos, logo: logos[0] || '' };
}

export function pruneArmLogos(arms: SchoolArm[], removed: string[], remaining: string[]): SchoolArm[] {
  const removedSet = new Set(removed);
  return arms.map((arm) => {
    if (!arm.logos.some((logo) => removedSet.has(logo))) return arm;
    const logos = remaining.filter((logo) => arm.logos.includes(logo));
    return { ...arm, logos, logo: logos[0] || '' };
  });
}
