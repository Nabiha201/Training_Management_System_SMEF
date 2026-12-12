export const BUSINESS_TYPES = [
  ['Manufacturing', 'ম্যানুফ্যাকচারিং/উৎপাদন (Manufacturing)'],
  ['Service', 'সার্ভিস/সেবা (Service)'],
  ['Trading', 'ট্রেডিং (Trading)'],
];

export const TRAINING_COLUMNS = [
  ['name', 'প্রশিক্ষণের নাম'], ['place', 'স্থান'], ['duration', 'সময়কাল'],
  ['organizer', 'আয়োজক প্রতিষ্ঠান'], ['year', 'বছর'],
];

// Centre-crops and shrinks the picture in the browser so uploads stay small.
export async function toPassportPhoto(file) {
  const img = await createImageBitmap(file);
  const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 360 });
  const scale = Math.max(300 / img.width, 360 / img.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 300, 360);
  ctx.drawImage(img, (300 - img.width * scale) / 2, (360 - img.height * scale) / 2, img.width * scale, img.height * scale);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export const NID = /^(\d{10}|\d{13}|\d{17})$/;
export const MOBILE = /^(\+?88)?01[3-9]\d{8}$/;

// Immediate check while typing; Bangla digits are accepted.
export function digitCheck(pattern, message) {
  const check = (input) => {
    const v = input.value.replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6).replace(/[\s-]/g, '');
    input.setCustomValidity(v && !pattern.test(v) ? message : '');
  };
  return {
    onInput: (e) => check(e.target),
    onBlur: (e) => { check(e.target); if (e.target.validationMessage) e.target.reportValidity(); },
  };
}
