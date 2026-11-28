import emailjs from '@emailjs/browser';

// EmailJS public identifiers (safe to ship to the browser). Can be overridden per deployment.
const EMAILJS_PUBLIC_KEY = process.env.REACT_APP_EMAILJS_PUBLIC_KEY || 'YGyR9zdv-DcSfXS1f';
const EMAILJS_SERVICE_ID = process.env.REACT_APP_EMAILJS_SERVICE_ID || 'service_1q84p7p';
const EMAILJS_TEMPLATE_ID = process.env.REACT_APP_EMAILJS_TEMPLATE_ID || 'template_wbn7fjs';
export const CONTACT_EMAIL = 'diasizzat222@gmail.com';

/** "UI/UX Design, Other: branding" from the selected interest ids. */
export const describeInterests = (selectedIds, options, otherLabel, otherText) =>
  options
    .filter((option) => selectedIds.includes(option.id))
    .map((option) => (option.id === 'other' && otherText?.trim() ? `${otherLabel}: ${otherText.trim()}` : option.label))
    .join(', ');

export async function sendContactEmail(formData, interestOptions, otherLabel) {
  const response = await emailjs.send(
    EMAILJS_SERVICE_ID,
    EMAILJS_TEMPLATE_ID,
    {
      to_email: CONTACT_EMAIL,
      from_name: formData.name.trim(),
      from_email: formData.email.trim(),
      interest: describeInterests(formData.interests, interestOptions, otherLabel, formData.otherInterest),
      message: formData.message.trim(),
    },
    { publicKey: EMAILJS_PUBLIC_KEY }
  );
  if (response?.status !== 200) throw new Error(`EmailJS responded with ${response?.status}`);
  return response;
}
