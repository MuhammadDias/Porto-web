import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FiArrowRight, FiGithub, FiInstagram, FiLinkedin, FiMail, FiMapPin, FiPhone } from 'react-icons/fi';
import { useLanguage } from '../../i18n';
import { CONTACT_EMAIL, sendContactEmail } from '../../utils/contactForm';

const socialLinks = [
  { icon: FiGithub, href: 'https://github.com/MuhammadDias', label: 'GitHub' },
  { icon: FiLinkedin, href: 'https://www.linkedin.com/in/m-dias-9a3364278', label: 'LinkedIn' },
  { icon: FiInstagram, href: 'https://www.instagram.com/userswallow_/', label: 'Instagram' },
];

const emptyForm = { name: '', email: '', message: '', interests: ['ui-ux-design'], otherInterest: '' };

export default function ContactSection() {
  const { t } = useLanguage();
  const [formData, setFormData] = useState(emptyForm);
  const [sending, setSending] = useState(false);

  const interests = useMemo(
    () => [
      { id: 'ui-ux-design', label: t('contact.interests.uiux') },
      { id: 'web-design', label: t('contact.interests.web') },
      { id: 'graphic-design', label: t('contact.interests.graphic') },
      { id: 'motion-graphics', label: t('contact.interests.motion') },
      { id: 'other', label: t('contact.interests.other') },
    ],
    [t]
  );

  const contactInfo = [
    { icon: FiMail, label: t('contact.email'), value: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
    { icon: FiPhone, label: t('contact.phone'), value: '+62 857 048 800 50', href: 'tel:+6285704880050' },
    { icon: FiMapPin, label: t('contact.location'), value: 'Sekargadung, Dukun, Gresik', href: 'https://www.google.com/maps/search/?api=1&query=Sekargadung%2C+Dukun%2C+Gresik', external: true },
  ];

  const handleChange = (event) => setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }));

  const toggleInterest = (id) =>
    setFormData((prev) => {
      const exists = prev.interests.includes(id);
      return {
        ...prev,
        interests: exists ? prev.interests.filter((item) => item !== id) : [...prev.interests, id],
        otherInterest: exists && id === 'other' ? '' : prev.otherInterest,
      };
    });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (sending) return;
    if (!formData.interests.length) {
      toast.error(t('contact.selectInterest'));
      return;
    }
    if (formData.interests.includes('other') && !formData.otherInterest.trim()) {
      toast.error(t('contact.otherRequired'));
      return;
    }
    setSending(true);
    try {
      await sendContactEmail(formData, interests, t('contact.interests.other'));
      toast.success(t('contact.success'));
      setFormData(emptyForm);
    } catch (error) {
      toast.error(t('contact.fail'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div className="sp-section-head">
        <div>
          <h2>{t('contact.title')}</h2>
          <p>{t('contact.subtitle')}</p>
        </div>
      </div>

      <div className="sp-contact">
        <div>
          <div className="sp-contact-list">
            {contactInfo.map((item) => {
              const Icon = item.icon;
              return (
                <a key={item.label} className="sp-contact-item" href={item.href} {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  <span className="sp-contact-icon">
                    <Icon size={16} />
                  </span>
                  <span>
                    <small>{item.label}</small>
                    <p>{item.value}</p>
                  </span>
                </a>
              );
            })}
          </div>

          <p className="sp-label">{t('contact.socials')}</p>
          <div className="sp-socials">
            {socialLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label}>
                  <Icon size={18} />
                </a>
              );
            })}
          </div>
        </div>

        <form className="sp-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>{t('contact.interest')}</legend>
            <div className="sp-chips">
              {interests.map((option) => (
                <button key={option.id} type="button" className="sp-chip" aria-pressed={formData.interests.includes(option.id)} onClick={() => toggleInterest(option.id)}>
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>

          {formData.interests.includes('other') && (
            <label>
              <span className="sr-only">{t('contact.otherPlaceholder')}</span>
              <input className="sp-input" type="text" name="otherInterest" value={formData.otherInterest} onChange={handleChange} required placeholder={t('contact.otherPlaceholder')} />
            </label>
          )}

          <label>
            <span>{t('contact.yourName')}</span>
            <input className="sp-input" type="text" name="name" autoComplete="name" value={formData.name} onChange={handleChange} required />
          </label>
          <label>
            <span>{t('contact.yourEmail')}</span>
            <input className="sp-input" type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} required />
          </label>
          <label>
            <span>{t('contact.yourMessage')}</span>
            <textarea className="sp-input" name="message" rows={5} value={formData.message} onChange={handleChange} required />
          </label>

          <div className="sp-form-submit">
            <button type="submit" className="sp-btn sp-btn-primary" disabled={sending}>
              {sending ? t('contact.sending') : t('contact.send')}
              {!sending && <FiArrowRight />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
