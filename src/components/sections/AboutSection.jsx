import React from 'react';
import { Link } from 'react-router-dom';
import { FiDownload, FiMail } from 'react-icons/fi';
import { useLanguage } from '../../i18n';
import { splitBio } from '../../utils/projectUtils';

const biodata = {
  name: 'Muhammad Dias Al Izzat',
  birthplace: 'Gresik',
  birthdate: '27 August 2005',
  status: 'Student',
  address: 'Sekargadung, Dukun, Gresik',
};

export default function AboutSection({ profile, onContact }) {
  const { t } = useLanguage();
  const { role, description } = splitBio(profile?.bio);
  const name = profile?.name || biodata.name;

  return (
    <div>
      <div className="sp-section-head">
        <h2>{t('about.title')}</h2>
      </div>
      <div className="sp-about">
        <div className="sp-about-photo">{profile?.avatar_url ? <img src={profile.avatar_url} alt={name} /> : name.charAt(0).toUpperCase()}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3>{name}</h3>
          <p className="sp-about-role">{role || t('home.role')}</p>
          <p className="sp-about-bio">{description || t('home.description')}</p>
          <dl className="sp-biodata">
            {Object.entries(biodata).map(([key, value]) => (
              <div key={key}>
                <dt>{t(`about.biodata.${key}`)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="sp-actions">
            {onContact ? (
              <button type="button" className="sp-btn sp-btn-primary" onClick={onContact}>
                <FiMail /> {t('home.contactMe')}
              </button>
            ) : (
              <Link className="sp-btn sp-btn-primary" to="/contact">
                <FiMail /> {t('home.contactMe')}
              </Link>
            )}
            <a className="sp-btn" href="/CV DPR Fest.jpg" download="CV_Muhammad_Dias.jpg">
              <FiDownload /> {t('about.downloadCv')}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
