import React from 'react';

/**
 * Builds the PDF in the browser and saves it. The PDF library (~1 MB) is only
 * downloaded the first time someone clicks "Download", never on page load.
 */
export async function downloadCvPdf(cv) {
  const [{ pdf }, { default: CvDocument }] = await Promise.all([import('@react-pdf/renderer'), import('./CvDocument')]);
  const blob = await pdf(React.createElement(CvDocument, { cv })).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = cv.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}
