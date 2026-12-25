import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useLanguage } from '../i18n';
import { CONTACT_EMAIL, sendContactEmail } from '../utils/contactForm';
import { INTEREST_OPTIONS } from '../components/layouts/portfolioContent';

const emptyForm = { name: '', email: '', message: '', interests: ['ui-ux-design'], otherInterest: '' };

/** Contact form state, validation, sending and "copy email" for layout themes. */
export function useContactForm() {
  const { t } = useLanguage();
  const [formData, setFormData] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const interests = useMemo(() => INTEREST_OPTIONS.map(([id, key]) => ({ id, label: t(`contact.interests.${key}`) })), [t]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const toggleInterest = (id) =>
    setFormData((previous) => {
      const exists = previous.interests.includes(id);
      return {
        ...previous,
        interests: exists ? previous.interests.filter((item) => item !== id) : [...previous.interests, id],
        otherInterest: exists && id === 'other' ? '' : previous.otherInterest,
      };
    });

  const update = (field) => (event) => setFormData((previous) => ({ ...previous, [field]: event.target.value }));

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      toast.success(t('contact.copied'));
    } catch (error) {
      toast.error(t('contact.copyFailed'));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (!formData.interests.length) {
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

  return { formData, interests, loading, copied, email: CONTACT_EMAIL, toggleInterest, update, copyEmail, handleSubmit };
}
