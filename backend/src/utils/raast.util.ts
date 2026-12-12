/** Removes spaces and dashes, uppercases, and turns a +92 / 92 mobile prefix into the local 0 form. */
export const normalizeRaastId = (value: string): string => {
  const compact = value.replace(/[\s-]/g, '').toUpperCase();
  const international = /^\+?92(3\d{9})$/.exec(compact);
  return international ? `0${international[1]}` : compact;
};

const MOBILE = /^03\d{9}$/;
const IBAN = /^PK\d{2}[A-Z]{4}[0-9A-Z]{16}$/;

/** True for a Pakistani mobile number (03XXXXXXXXX) or a PK IBAN, after normalizing. */
export const isRaastId = (normalized: string): boolean => MOBILE.test(normalized) || IBAN.test(normalized);
