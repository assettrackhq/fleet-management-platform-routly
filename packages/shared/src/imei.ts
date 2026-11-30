/** Catalogue tracker families whose network identity is an IMEI. */
export function expectsImei(
  type: { vendor: string; protocol?: string | null } | null | undefined
): boolean {
  const families = ['teltonika', 'queclink', 'concox', 'ruptela'];
  return (
    !!type &&
    [type.vendor, type.protocol].some((value) =>
      families.includes(value?.toLowerCase().trim() ?? '')
    )
  );
}

/** Fifteen decimal digits, including the IMEI's Luhn check digit. */
export function isValidImei(ident: string): boolean {
  if (!/^\d{15}$/.test(ident)) return false;
  let sum = 0;
  for (let index = 0; index < ident.length; index++) {
    let digit = Number(ident[index]);
    if (index % 2 === 1) digit *= 2;
    sum += digit > 9 ? digit - 9 : digit;
  }
  return sum % 10 === 0;
}
