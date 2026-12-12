// Lets applicants type numbers with Bangla digits.
export const toEnglishDigits = (s) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
export const normalizeMobile = (s) => toEnglishDigits(s).replace(/[\s-]/g, '').replace(/^\+?88/, '');
