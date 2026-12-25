import { Clapperboard, Code2, Cpu, Database, Palette, Wrench } from 'lucide-react';

/**
 * Static portfolio content shared by the layout themes (Material, Apple).
 * Data that lives in Supabase (profile, projects, skills...) is not here.
 */

const SKILL_ICON_RULES = [
  { pattern: /motion|video|premiere|after effects|multimedia|editing/, icon: Clapperboard },
  { pattern: /ui|ux|design|photoshop|illustrator|figma|graphic/, icon: Palette },
  { pattern: /database|sql|backend|node|server|api|supabase/, icon: Database },
  { pattern: /ai|machine learning|python|data/, icon: Cpu },
  { pattern: /tool|git|docker|linux/, icon: Wrench },
  { pattern: /front|react|javascript|typescript|web|developer|html|css/, icon: Code2 },
];

/** Line icon (lucide component) that best matches a skill's name/category. */
export const getSkillIcon = (skill) => {
  const descriptor = `${skill?.name || ''} ${skill?.category || ''}`.toLowerCase();
  return SKILL_ICON_RULES.find(({ pattern }) => pattern.test(descriptor))?.icon || Code2;
};

export const clampLevel = (level) => Math.min(100, Math.max(0, Number(level) || 0));

export const SOCIALS = [
  { id: 'github', label: 'GitHub', href: 'https://github.com/MuhammadDias', materialIcon: 'code' },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/m-dias-9a3364278', materialIcon: 'hub' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/userswallow_/', materialIcon: 'photo_camera' },
];

/** [form value, i18n key under contact.interests] */
export const INTEREST_OPTIONS = [
  ['ui-ux-design', 'uiux'],
  ['web-design', 'web'],
  ['graphic-design', 'graphic'],
  ['motion-graphics', 'motion'],
  ['other', 'other'],
];

export const OWNER = {
  fullName: 'Muhammad Dias Al Izzat',
  location: 'Sekargadung, Dukun, Gresik',
  locationShort: 'Sekargadung, Gresik',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sekargadung%2C+Dukun%2C+Gresik',
  phoneLabel: '+62 857 048 800 50',
  phoneHref: 'tel:+6285704880050',
};

/** Biodata rows; keys match i18n about.biodata.* */
export const getBiodata = (profile) => ({
  name: profile?.name || OWNER.fullName,
  birthplace: 'Gresik',
  birthdate: '27 August 2005',
  status: 'Student',
  address: OWNER.location,
});
