import { describeInterests } from './contactForm';

const options = [
  { id: 'ui-ux-design', label: 'UI/UX Design' },
  { id: 'web-design', label: 'Web Design' },
  { id: 'other', label: 'Other' },
];

describe('describeInterests', () => {
  it('lists selected labels in option order', () => {
    expect(describeInterests(['web-design', 'ui-ux-design'], options, 'Other', '')).toBe('UI/UX Design, Web Design');
  });

  it('appends the free-text "other" detail', () => {
    expect(describeInterests(['other', 'web-design'], options, 'Lainnya', ' branding ')).toBe('Web Design, Lainnya: branding');
  });
});
