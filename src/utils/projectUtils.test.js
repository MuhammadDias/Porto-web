import {
  formatCount,
  normalizeCategory,
  parseTags,
  plainText,
  projectHasCategory,
  projectMatchesSearch,
  safeExternalUrl,
  splitBio,
  uniqueCategories,
} from './projectUtils';

describe('parseTags', () => {
  it('parses JSON arrays', () => {
    expect(parseTags('["React", " Tailwind "]')).toEqual(['React', 'Tailwind']);
  });

  it('falls back to comma separated text', () => {
    expect(parseTags('React, Node ,, Figma')).toEqual(['React', 'Node', 'Figma']);
  });

  it('handles arrays, empty and invalid values', () => {
    expect(parseTags(['a', ' b '])).toEqual(['a', 'b']);
    expect(parseTags('')).toEqual([]);
    expect(parseTags(null)).toEqual([]);
    expect(parseTags(42)).toEqual([]);
    expect(parseTags('{"a":1}')).toEqual(['{"a":1}']);
  });
});

describe('categories', () => {
  it('normalizes spacing, case and separators', () => {
    expect(normalizeCategory('Web Design')).toBe('web-design');
    expect(normalizeCategory('web_design')).toBe('web-design');
    expect(normalizeCategory(' WEB-design ')).toBe('web-design');
  });

  it('matches route slugs against stored categories', () => {
    const project = { category: 'web-design, Motion Graphics' };
    expect(projectHasCategory(project, 'web design')).toBe(true);
    expect(projectHasCategory(project, 'motion-graphics')).toBe(true);
    expect(projectHasCategory(project, 'branding')).toBe(false);
    expect(projectHasCategory(project, 'all')).toBe(true);
    expect(projectHasCategory({ category: null }, 'web')).toBe(false);
  });

  it('deduplicates categories that only differ by format', () => {
    expect(uniqueCategories([{ category: 'web-design' }, { category: 'Web Design, UI' }, {}])).toEqual(['web-design', 'UI']);
  });
});

describe('projectMatchesSearch', () => {
  const project = { title: 'Porto', description: 'React site', category: 'web', tags: '["Supabase"]' };

  it('searches title, description, category and tags', () => {
    expect(projectMatchesSearch(project, 'porto')).toBe(true);
    expect(projectMatchesSearch(project, 'REACT')).toBe(true);
    expect(projectMatchesSearch(project, 'supabase')).toBe(true);
    expect(projectMatchesSearch(project, 'vue')).toBe(false);
    expect(projectMatchesSearch(project, '  ')).toBe(true);
  });
});

describe('safeExternalUrl', () => {
  it('only allows http and https', () => {
    expect(safeExternalUrl('https://github.com/a/b')).toBe('https://github.com/a/b');
    // eslint-disable-next-line no-script-url
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('not a url')).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
  });
});

describe('formatting', () => {
  it('formats counts', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1000)).toBe('1k');
    expect(formatCount(1530)).toBe('1.5k');
    expect(formatCount(2000000)).toBe('2M');
    expect(formatCount(undefined)).toBe('0');
  });

  it('splits bio into role and description', () => {
    expect(splitBio('Designer\nI build things.\nMore.')).toEqual({ role: 'Designer', description: 'I build things.\nMore.' });
    expect(splitBio('Only role')).toEqual({ role: 'Only role', description: '' });
    expect(splitBio(null)).toEqual({ role: '', description: '' });
  });
});

describe('plainText', () => {
  it('strips markdown from AI descriptions', () => {
    expect(plainText('Built on **FastAPI** with `OpenCV` and __React__.')).toBe('Built on FastAPI with OpenCV and React.');
    expect(plainText('## Title\nSee [docs](https://x.dev)')).toBe('Title\nSee docs');
    expect(plainText(null)).toBe('');
  });
});
