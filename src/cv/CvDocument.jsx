import React from 'react';
import { Document, Font, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { packContactLines } from './cvLayout';

// Never hyphenate: a URL split as "github.com/Muham-madDias" or a dangling "|-" looks broken.
// Words that do not fit move to the next line as a whole.
Font.registerHyphenationCallback((word) => [word]);

/**
 * ATS-friendly CV: single column, real (selectable) text, standard section
 * headings, no tables, images or icons. Uses the built-in Helvetica font so
 * nothing has to be downloaded to generate the PDF.
 */

const INK = '#111111';
const MUTED = '#444444';

const styles = StyleSheet.create({
  page: { paddingVertical: 36, paddingHorizontal: 42, fontFamily: 'Helvetica', fontSize: 10, lineHeight: 1.4, color: INK },
  name: { fontSize: 20, fontFamily: 'Helvetica-Bold', lineHeight: 1.2 },
  headline: { fontSize: 11, marginTop: 2, color: MUTED },
  contact: { marginTop: 6, fontSize: 9, color: MUTED },
  link: { color: MUTED, textDecoration: 'none' },
  section: { marginTop: 12 },
  sectionTitle: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingBottom: 2,
    marginBottom: 5,
    borderBottomWidth: 0.75,
    borderBottomColor: INK,
  },
  entry: { marginBottom: 7 },
  entryHead: { flexDirection: 'row', justifyContent: 'space-between' },
  entryTitle: { fontFamily: 'Helvetica-Bold', flexShrink: 1, paddingRight: 8 },
  period: { color: MUTED, flexShrink: 0 },
  subtitle: { color: MUTED },
  entrySummary: { marginTop: 1.5, fontFamily: 'Helvetica-Oblique' },
  bullet: { flexDirection: 'row', marginTop: 1.5 },
  bulletMark: { width: 10 },
  bulletText: { flex: 1 },
  line: { marginBottom: 2 },
  lineLabel: { fontFamily: 'Helvetica-Bold' },
});

const ContactItem = ({ item }) =>
  item.href ? (
    <Link src={item.href} style={styles.link}>
      {item.text}
    </Link>
  ) : (
    item.text
  );

/**
 * Items packed into lines up front, so a line only ever breaks between two items
 * (react-pdf adds a stray "-" when it wraps where a text run meets a link).
 */
const PackedLines = ({ items, fontSize, style }) => (
  <View style={style}>
    {packContactLines(items, { fontSize }).map((line, lineIndex) => (
      <Text key={lineIndex} style={{ fontSize }}>
        {line.map((item, index) => (
          <React.Fragment key={`${item.text}-${index}`}>
            {index > 0 ? '  |  ' : ''}
            <ContactItem item={item} />
          </React.Fragment>
        ))}
      </Text>
    ))}
  </View>
);

const subtitleItems = (entry) => [...(entry.subtitle ? entry.subtitle.split(' | ').map((text) => ({ text })) : []), ...(entry.link ? [entry.link] : [])];

const Entry = ({ entry }) => (
  <View style={styles.entry} wrap={entry.bullets.length > 3 || entry.paragraph.length > 400}>
    <View style={styles.entryHead}>
      <Text style={styles.entryTitle}>{entry.title}</Text>
      {entry.period ? <Text style={styles.period}>{entry.period}</Text> : null}
    </View>
    {entry.subtitle || entry.link ? <PackedLines items={subtitleItems(entry)} fontSize={10} style={styles.subtitle} /> : null}
    {entry.summary ? <Text style={styles.entrySummary}>{entry.summary}</Text> : null}
    {entry.paragraph ? <Text style={{ marginTop: 1.5 }}>{entry.paragraph}</Text> : null}
    {entry.bullets.map((bullet, index) => (
      <View key={index} style={styles.bullet}>
        <Text style={styles.bulletMark}>•</Text>
        <Text style={styles.bulletText}>{bullet}</Text>
      </View>
    ))}
  </View>
);

export default function CvDocument({ cv }) {
  return (
    <Document title={cv.name ? `CV - ${cv.name}` : 'CV'} author={cv.name} subject={cv.headline} language={cv.lang} creator="Portfolio CV" producer="Portfolio CV">
      <Page size="A4" style={styles.page}>
        <Text style={styles.name}>{cv.name}</Text>
        {cv.headline ? <Text style={styles.headline}>{cv.headline}</Text> : null}
        {cv.contact.length ? <PackedLines items={cv.contact} fontSize={9} style={styles.contact} /> : null}

        {cv.sections.map((section) => (
          <View key={section.id} style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={40}>
              {section.title}
            </Text>
            {section.paragraph ? <Text>{section.paragraph}</Text> : null}
            {section.entries?.map((entry) => (
              <Entry key={entry.id} entry={entry} />
            ))}
            {section.lines?.map((line, index) => (
              <Text key={index} style={styles.line}>
                {line.label ? <Text style={styles.lineLabel}>{line.label}: </Text> : null}
                {line.text}
              </Text>
            ))}
          </View>
        ))}
      </Page>
    </Document>
  );
}
