import React from 'react';

/**
 * PDF rendering for the CV. The PDF library (~1 MB) is only downloaded the first
 * time it is needed, never on page load. The public download and the admin
 * preview use the same renderer, so the preview is exactly what gets downloaded.
 */
export async function renderCvBlob(cv) {
  const [{ pdf }, { default: CvDocument }] = await Promise.all([import('@react-pdf/renderer'), import('./CvDocument')]);
  return pdf(React.createElement(CvDocument, { cv })).toBlob();
}

/** Number of pages in a rendered PDF (reads the page tree's /Count). */
export async function countPdfPages(blob) {
  const text = new TextDecoder('latin1').decode(await blob.arrayBuffer());
  const counts = [...text.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g)].map((match) => Number(match[1]));
  if (counts.length) return Math.max(...counts);
  return (text.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
}

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function downloadCvPdf(cv) {
  saveBlob(await renderCvBlob(cv), cv.fileName);
}
