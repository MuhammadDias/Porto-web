import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiDownload, FiLoader } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useLanguage } from '../i18n';
import { useTheme } from '../theme';
import { getCvData } from '../supabase/cvApi';
import ThemeLoader from '../components/ThemeLoader';
import { buildCv } from './cvModel';
import { downloadCvPdf } from './downloadCv';
import './CvPage.css';

/** Separators are CSS borders; the first item of every wrapped line hides its own (see .cv-contact). */
const ContactList = ({ items }) => (
  <div className="cv-contact">
    <ul>
      {items.map((item, index) => (
        <li key={`${item.text}-${index}`}>
          {item.href ? (
            <a href={item.href} target={item.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
              {item.text}
            </a>
          ) : (
            <span>{item.text}</span>
          )}
        </li>
      ))}
    </ul>
  </div>
);

const Entry = ({ entry }) => (
  <div className="cv-entry">
    <div className="cv-entry-head">
      <h3>{entry.title}</h3>
      {entry.period && <span className="cv-period">{entry.period}</span>}
    </div>
    {(entry.subtitle || entry.link) && (
      <p className="cv-subtitle">
        {entry.subtitle}
        {entry.subtitle && entry.link && <span className="cv-sep"> | </span>}
        {entry.link && (
          <a href={entry.link.href} target="_blank" rel="noreferrer">
            {entry.link.text}
          </a>
        )}
      </p>
    )}
    {entry.summary && <p className="cv-entry-summary">{entry.summary}</p>}
    {entry.paragraph && <p>{entry.paragraph}</p>}
    {entry.bullets.length > 0 && (
      <ul>
        {entry.bullets.map((bullet, index) => (
          <li key={index}>{bullet}</li>
        ))}
      </ul>
    )}
  </div>
);

export default function CvPage() {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const variantSlug = new URLSearchParams(location.search).get('v');

  useEffect(() => {
    let active = true;
    getCvData({ variantSlug })
      .then((result) => active && setData(result))
      .catch(() => active && setError(true));
    return () => {
      active = false;
    };
  }, [variantSlug]);

  // Public page: the phone number is left out when the admin chose to hide it.
  const cv = useMemo(() => (data ? buildCv(data, { includePhone: !data.cvProfile?.hide_phone_public }) : null), [data]);

  useEffect(() => {
    const previous = document.title;
    if (cv?.name) document.title = `CV - ${cv.name}`;
    return () => {
      document.title = previous;
    };
  }, [cv?.name]);

  const handleDownload = async () => {
    if (!cv || downloading) return;
    setDownloading(true);
    try {
      await downloadCvPdf(cv);
    } catch (err) {
      console.error('CV PDF generation failed:', err);
      toast.error(t('cv.failed'));
    } finally {
      setDownloading(false);
    }
  };

  if (!cv && !error) return <ThemeLoader />;

  return (
    <div className={`cv-shell cv-shell--${theme === 'light' ? 'light' : 'dark'}`}>
      <header className="cv-toolbar">
        <Link to="/" className="cv-back">
          <FiArrowLeft aria-hidden="true" /> {t('cv.backToSite')}
        </Link>
        {data?.variants?.length > 1 && (
          <select className="cv-variant" value={data.variant?.slug || ''} onChange={(event) => navigate(event.target.value ? `/cv?v=${encodeURIComponent(event.target.value)}` : '/cv')} aria-label="CV version">
            {!data.variants.some((variant) => variant.is_default) && <option value="">All</option>}
            {data.variants.map((variant) => (
              <option key={variant.id} value={variant.slug}>
                {variant.name}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="cv-download" onClick={handleDownload} disabled={!cv || downloading}>
          {downloading ? <FiLoader className="cv-spin" aria-hidden="true" /> : <FiDownload aria-hidden="true" />}
          {downloading ? t('cv.generating') : t('cv.download')}
        </button>
      </header>

      {error ? (
        <p className="cv-message">{t('cv.loadFailed')}</p>
      ) : (
        <>
          <p className="cv-note">{t('cv.atsNote')}</p>
          <article className="cv-paper" lang={cv.lang} aria-label={t('cv.title')}>
            <header className="cv-head">
              <h1>{cv.name || t('cv.title')}</h1>
              {cv.headline && <p className="cv-headline">{cv.headline}</p>}
              {cv.contact.length > 0 && <ContactList items={cv.contact} />}
            </header>

            {cv.sections.length === 0 && <p className="cv-message">{t('cv.empty')}</p>}

            {cv.sections.map((section) => (
              <section key={section.id} className="cv-section">
                <h2>{section.title}</h2>
                {section.paragraph && <p>{section.paragraph}</p>}
                {section.entries?.map((entry) => (
                  <Entry key={entry.id} entry={entry} />
                ))}
                {section.lines?.map((line, index) => (
                  <p key={index} className="cv-line">
                    {line.label && <strong>{line.label}: </strong>}
                    {line.text}
                  </p>
                ))}
              </section>
            ))}
          </article>
        </>
      )}
    </div>
  );
}
