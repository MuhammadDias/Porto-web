import React, { useMemo, useState } from 'react';
import { FiArrowRight, FiCheck, FiGithub, FiInstagram, FiLinkedin, FiMail, FiMapPin, FiPhone } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useLanguage } from '../i18n';
import { sendContactEmail } from '../utils/contactForm';

const socialLinks = [
  { icon: FiGithub, href: 'https://github.com/MuhammadDias', label: 'GitHub' },
  { icon: FiLinkedin, href: 'https://www.linkedin.com/in/m-dias-9a3364278', label: 'LinkedIn' },
  { icon: FiInstagram, href: 'https://www.instagram.com/userswallow_/', label: 'Instagram' },
];

const emptyForm = { name: '', email: '', message: '', interests: ['ui-ux-design'], otherInterest: '' };

export default function Contact() {
  const [formData, setFormData] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const { t } = useLanguage();

  const contactInfo = [
    { icon: FiMail, label: t('contact.email'), value: 'diasizzat222@gmail.com', href: 'mailto:diasizzat222@gmail.com' },
    { icon: FiPhone, label: t('contact.phone'), value: '+62 857 048 800 50', href: 'tel:+6285704880050' },
    {
      icon: FiMapPin,
      label: t('contact.location'),
      value: 'Sekargadung, Dukun, Gresik',
      href: 'https://www.google.com/maps/search/?api=1&query=Sekargadung%2C+Dukun%2C+Gresik',
      external: true,
    },
  ];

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

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const toggleInterest = (interestId) => {
    setFormData((prev) => {
      const exists = prev.interests.includes(interestId);
      return {
        ...prev,
        interests: exists ? prev.interests.filter((id) => id !== interestId) : [...prev.interests, interestId],
        otherInterest: exists && interestId === 'other' ? '' : prev.otherInterest,
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    if (formData.interests.length === 0) {
      toast.error(t('contact.selectInterest'));
      return;
    }
    if (formData.interests.includes('other') && !formData.otherInterest.trim()) {
      toast.error(t('contact.otherRequired'));
      return;
    }

    setLoading(true);
    try {
      await sendContactEmail(formData, interests, t('contact.interests.other'));
      toast.success(t('contact.success'));
      setFormData(emptyForm);
    } catch (error) {
      toast.error(t('contact.fail'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative overflow-hidden pb-12 pt-6 md:pb-14 md:pt-12">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-[-8rem] top-[-4rem] h-72 w-72 rounded-full bg-white/[0.04] blur-3xl" />
        <div className="absolute bottom-[-8rem] right-[-8rem] h-80 w-80 rounded-full bg-[#ff7a00]/[0.05] blur-3xl" />
      </div>

      <div className="container relative mx-auto grid items-start gap-4 px-4 md:grid-cols-2 md:gap-6 md:px-8">
        <section className="surface p-5 md:p-8">
          <h1 className="mb-3 text-3xl font-semibold text-white md:text-4xl">{t('contact.title')}</h1>
          <p className="mb-5 text-sm text-slate-300 md:mb-6 md:text-base">{t('contact.subtitle')}</p>

          <div className="space-y-3">
            {contactInfo.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="group flex items-center gap-3 rounded-xl border border-slate-800 bg-black/30 p-3 transition-colors hover:border-slate-600 hover:bg-slate-900"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-slate-400">{item.label}</span>
                    <span className="block truncate text-sm text-white">{item.value}</span>
                  </span>
                </a>
              );
            })}
          </div>

          <p className="mb-3 mt-6 text-xs uppercase tracking-[0.18em] text-slate-400">{t('contact.socials')}</p>
          <div className="flex gap-2">
            {socialLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" className="icon-button h-11 w-11 bg-black/30 text-slate-300 hover:text-white" aria-label={item.label}>
                  <Icon className="h-4 w-4" />
                </a>
              );
            })}
          </div>
        </section>

        <section className="surface p-5 md:p-8">
          <h2 className="mb-4 text-xl font-semibold text-white">{t('contact.sendMessage')}</h2>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
            <fieldset>
              <legend className="mb-1 block text-sm text-slate-300">{t('contact.interest')}</legend>
              <p className="mb-3 text-xs text-slate-400">{t('contact.selectMultiple')}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {interests.map((option) => {
                  const selected = formData.interests.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleInterest(option.id)}
                      className={`contact-interest-chip flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-all active:scale-[0.98] ${
                        selected ? 'contact-interest-chip-active border-white bg-white text-slate-950' : 'border-slate-700 bg-black/30 text-slate-300 hover:border-slate-500 hover:bg-slate-900'
                      }`}
                    >
                      {option.label}
                      {selected && <FiCheck className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {formData.interests.includes('other') && (
              <label className="block">
                <span className="sr-only">{t('contact.otherPlaceholder')}</span>
                <input type="text" name="otherInterest" placeholder={t('contact.otherPlaceholder')} value={formData.otherInterest} onChange={handleChange} required className="input-base" />
              </label>
            )}

            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-300">{t('contact.yourName')}</span>
              <input type="text" name="name" autoComplete="name" value={formData.name} onChange={handleChange} required className="input-base" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-300">{t('contact.yourEmail')}</span>
              <input type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} required className="input-base" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-300">{t('contact.yourMessage')}</span>
              <textarea name="message" value={formData.message} onChange={handleChange} rows={6} required className="input-base resize-y" />
            </label>

            <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
              {loading ? t('contact.sending') : t('contact.send')}
              {!loading && <FiArrowRight className="h-4 w-4" />}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
