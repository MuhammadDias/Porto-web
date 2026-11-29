jest.mock('../supabase/client', () => ({ supabase: {} }));

import { buildCv, byRecency, formatPeriod, formatYears, cvLabels } from './cvModel';
import { checkCv, findCliches, similarity, unknownTools } from './cvChecks';
import { displayUrl, isTemporaryUrl } from './cvLinks';
import { isRoleLike, normalizeSkillName, suggestSkillsFromTags, tidyTags } from './cvSkills';
import { hashString } from './cvHash';

const en = cvLabels('en');
const id = cvLabels('id');

describe('dates', () => {
  test('same start and end month is written once', () => {
    expect(formatPeriod('2024-05-01', '2024-05-20', false, en)).toBe('May 2024');
    expect(formatPeriod('2024-01-01', '2024-03-01', false, en)).toBe('Jan 2024 – Mar 2024');
  });
  test('present follows the CV language', () => {
    expect(formatPeriod('2024-10-01', null, true, en)).toBe('Oct 2024 – Present');
    expect(formatPeriod('2024-10-01', null, true, id)).toBe('Okt 2024 – Sekarang');
  });
  test('education shows years, with expected graduation while studying', () => {
    expect(formatYears('2022-08-01', '2026-07-01', true, en)).toBe('2022 – 2026 (expected)');
    expect(formatYears('2019-07-01', '2022-06-01', false, en)).toBe('2019 – 2022');
    expect(formatYears('2023-08-01', null, true, id)).toBe('2023 – Sekarang');
  });
  test('ongoing first, then newest start date', () => {
    const rows = [
      { id: 'old', start_date: '2023-12-01', end_date: '2024-10-01' },
      { id: 'cur-old', start_date: '2023-08-01', current: true },
      { id: 'new', start_date: '2024-05-01', end_date: '2024-05-01' },
      { id: 'cur-new', start_date: '2024-10-01', current: true },
    ];
    expect(rows.sort(byRecency).map((row) => row.id)).toEqual(['cur-new', 'cur-old', 'new', 'old']);
  });
});

describe('links', () => {
  test('temporary hosts are detected', () => {
    expect(isTemporaryUrl('https://simon-tall-concluded-equations.trycloudflare.com')).toBe(true);
    expect(isTemporaryUrl('abc.ngrok-free.app')).toBe(true);
    expect(isTemporaryUrl('http://localhost:3000')).toBe(true);
    expect(isTemporaryUrl('http://192.168.1.10')).toBe(true);
    expect(isTemporaryUrl('https://github.com/me')).toBe(false);
  });
  test('display text is short, long links get a label', () => {
    expect(displayUrl('https://www.linkedin.com/in/m-dias/?utm=x')).toBe('linkedin.com/in/m-dias');
    expect(displayUrl('https://drive.google.com/drive/folders/12QsiaRivHtsZBBSqO3qDX_R4vRO3JaTF?usp=drive_link')).toBe('Google Drive');
    expect(displayUrl('instagram.com/p/DQGATcSDxyd')).toBe('Instagram');
    expect(displayUrl('https://muhammaddias.github.io/Blockchain-simulator/')).toBe('muhammaddias.github.io/Blockchain-simulator');
  });
});

describe('skills and tags', () => {
  test('job titles are recognised', () => {
    expect(isRoleLike('FrontEnd Developer')).toBe(true);
    expect(isRoleLike('Back End')).toBe(true);
    expect(isRoleLike('Fullstack')).toBe(true);
    expect(isRoleLike('React')).toBe(false);
    expect(isRoleLike('UI/UX')).toBe(false);
  });
  test('canonical spelling', () => {
    expect(normalizeSkillName('nextjs')).toBe('Next.js');
    expect(normalizeSkillName('Photoshop')).toBe('Adobe Photoshop');
    expect(normalizeSkillName('OPEN CV')).toBe('OpenCV');
    expect(normalizeSkillName('BLOCKCHAIN')).toBe('Blockchain');
    expect(normalizeSkillName('MACHINE LEARNING')).toBe('Machine Learning');
  });
  test('tags: no roles, no duplicates, max 5', () => {
    expect(tidyTags(['Front End', 'Back End', 'Fullstack', 'UI/UX'])).toEqual(['UI/UX Design']);
    expect(tidyTags(['HTML', 'html5', 'CSS', 'JAVASCRIPT', 'Bootstrap', 'Figma', 'React'])).toEqual(['HTML', 'CSS', 'JavaScript', 'Bootstrap', 'Figma']);
  });
  test('suggestions come from known tags only and skip existing skills', () => {
    const out = suggestSkillsFromTags([{ tags: ['nextjs', 'FastAPI', 'Team Profile'] }, { tags: ['Next.js'] }], [{ name: 'FastAPI' }]);
    expect(out.map((item) => item.name)).toEqual(['Next.js']);
  });
});

describe('checks', () => {
  test('tools that are not in the source are flagged', () => {
    expect(unknownTools('Developed web application features using C#', 'Portfolio platform for web apps, HTML CSS')).toEqual(['C#']);
    expect(unknownTools('Built a Next.js frontend', 'Next.js game, FastAPI backend')).toEqual([]);
    expect(unknownTools('Planned the next release with the team', '')).toEqual([]);
  });
  test('cliches and similar bullets', () => {
    expect(findCliches('Enterprise-grade OCR app with high-performance recognition')).toEqual(['enterprise-grade', 'high-performance']);
    const a = 'Managed live streaming operations and audio-visual delivery during Immersive Fiesta events';
    const b = 'Managed live streaming operations and audio-visual delivery during TRM Expo events';
    expect(similarity(a, b)).toBeGreaterThanOrEqual(0.5);
    expect(similarity(a, 'Designed Instagram feed posts in Adobe Photoshop')).toBeLessThan(0.2);
  });

  test('buildCv + checkCv end to end', () => {
    const data = {
      profile: { name: 'Test User', bio: 'Designer\nI design things.' },
      cvProfile: { full_name: 'Test User', phone: '+62 812', website: 'https://x.trycloudflare.com', cv_language: 'en' },
      projects: [
        { id: 'p1', title: 'Smart Portofolio Website AI Based for generate project description', tags: '["React","FRONT END"]', role: 'Fullstack', cv_bullets: ['Built the site using C#'], show_in_cv: true },
      ],
      experiences: [
        { id: 'e1', title: 'Broadcast', company: 'A', start_date: '2024-05-01', end_date: '2024-05-01', cv_bullets: ['Managed live streaming operations during Immersive Fiesta events', 'x y z'] },
        { id: 'e2', title: 'Broadcast', company: 'B', start_date: '2024-01-01', end_date: '2024-01-01', cv_bullets: ['Managed live streaming operations during TRM Expo events', 'a b c'] },
      ],
      skills: [{ name: 'FrontEnd Developer', category: 'frontend' }, { name: 'photoshop', category: 'graphic-design' }],
      education: [{ id: 'u1', institution: 'Uni', degree: 'B.Eng', field: 'Multimedia', start_date: '2022-08-01', end_date: '2026-07-01', current: true }],
    };
    const cv = buildCv(data, { includePhone: false });
    expect(cv.contact.map((item) => item.text)).toEqual([]);
    expect(cv.sections.map((section) => section.id)).toEqual(['summary', 'education', 'experience', 'projects', 'skills']);
    expect(cv.sections.find((s) => s.id === 'experience').entries[0].period).toBe('May 2024');
    expect(cv.sections.find((s) => s.id === 'projects').entries[0].subtitle).toBe('Fullstack | React');
    expect(cv.sections.find((s) => s.id === 'skills').lines).toEqual([{ label: 'Design Tools', text: 'Adobe Photoshop' }]);

    const { warnings } = checkCv(cv, { pages: 2 });
    const text = warnings.map((w) => w.message).join('\n');
    expect(warnings[0].level).toBe('error');
    expect(text).toMatch(/2 pages/);
    expect(text).toMatch(/temporary link/);
    expect(text).toMatch(/FrontEnd Developer/);
    expect(text).toMatch(/characters/);
    expect(text).toMatch(/C#/);
    expect(text).toMatch(/almost the same bullet/);
  });

  test('variants pick their own items in order', () => {
    const cv = buildCv({
      cvProfile: { headline: 'Base' },
      variant: { id: 'v', name: 'Dev', slug: 'dev', headline: 'Developer', project_ids: ['b', 'a'], experience_ids: [] },
      projects: [
        { id: 'a', title: 'A', show_in_cv: false },
        { id: 'b', title: 'B' },
        { id: 'c', title: 'C' },
      ],
    });
    expect(cv.headline).toBe('Developer');
    expect(cv.sections.find((s) => s.id === 'projects').entries.map((e) => e.title)).toEqual(['B', 'A']);
    expect(cv.fileName).toMatch(/-dev\.pdf$/);
  });
});

test('hash is stable and input-sensitive', () => {
  expect(hashString('abc')).toBe(hashString('abc'));
  expect(hashString('abc')).not.toBe(hashString('abd'));
});

describe('layout and AI cache', () => {
  const { packContactLines, textWidth } = require('./cvLayout');
  const { cvTextState } = require('./cvAi');

  test('contact items are never split across lines', () => {
    const items = ['someone.long.email@gmail.com', '+6285700000000', 'Gresik, East Java', 'linkedin.com/in/m-dias-9a3364278', 'github.com/MuhammadDias'].map((text) => ({ text }));
    const lines = packContactLines(items, { fontSize: 9 });
    expect(lines.flat()).toEqual(items);
    lines.forEach((line) => {
      const width = line.reduce((sum, item, index) => sum + textWidth(item.text, 9) + (index ? textWidth('  |  ', 9) : 0), 0);
      expect(width).toBeLessThanOrEqual((595 - 84) * 0.96);
    });
  });

  test('cv text state: empty, ai, edited, legacy', () => {
    const ai = { input_hash: 'x', summary: 'S', bullets: ['One', 'Two'] };
    expect(cvTextState({ cv_bullets: [] })).toBe('empty');
    expect(cvTextState({ cv_bullets: ['One', 'Two'], cv_summary: 'S', cv_ai: ai })).toBe('ai');
    expect(cvTextState({ cv_bullets: ['One', 'Two (edited)'], cv_summary: 'S', cv_ai: ai })).toBe('edited');
    expect(cvTextState({ cv_bullets: ['One', 'Two'], cv_summary: 'S changed', cv_ai: ai })).toBe('edited');
    expect(cvTextState({ cv_bullets: ['Old'] })).toBe('legacy');
  });
});

test('a tag that repeats part of another tag is dropped', () => {
  const { tidyTags: tidy } = require('./cvSkills');
  expect(tidy(['Graphic Design', 'design'])).toEqual(['Graphic Design']);
});
