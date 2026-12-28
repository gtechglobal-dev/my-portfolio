export interface PhoneCountry {
  code: string;
  name: string;
  dial: string;
  trunkPrefixes: string[];
}

type CountryTuple = [code: string, name: string, dial: string, trunks?: string];

const COUNTRY_DATA: CountryTuple[] = [
  ['DZ', 'Algeria', '213', '0'],
  ['AO', 'Angola', '244', ''],
  ['BJ', 'Benin', '229', ''],
  ['BW', 'Botswana', '267', ''],
  ['BF', 'Burkina Faso', '226', ''],
  ['BI', 'Burundi', '257', ''],
  ['CV', 'Cabo Verde', '238', ''],
  ['CM', 'Cameroon', '237', ''],
  ['CF', 'Central African Republic', '236', ''],
  ['TD', 'Chad', '235', ''],
  ['KM', 'Comoros', '269', ''],
  ['CG', 'Republic of the Congo', '242', ''],
  ['CD', 'Democratic Republic of the Congo', '243', '0'],
  ['CI', "Côte d'Ivoire", '225', ''],
  ['DJ', 'Djibouti', '253', ''],
  ['EG', 'Egypt', '20', '0'],
  ['GQ', 'Equatorial Guinea', '240', ''],
  ['ER', 'Eritrea', '291', '0'],
  ['SZ', 'Eswatini', '268', ''],
  ['ET', 'Ethiopia', '251', '0'],
  ['GA', 'Gabon', '241', ''],
  ['GM', 'Gambia', '220', ''],
  ['GH', 'Ghana', '233', '0'],
  ['GN', 'Guinea', '224', ''],
  ['GW', 'Guinea-Bissau', '245', ''],
  ['KE', 'Kenya', '254', '0'],
  ['LS', 'Lesotho', '266', ''],
  ['LR', 'Liberia', '231', '0'],
  ['LY', 'Libya', '218', '0'],
  ['MG', 'Madagascar', '261', '0'],
  ['MW', 'Malawi', '265', '0'],
  ['ML', 'Mali', '223', ''],
  ['MR', 'Mauritania', '222', ''],
  ['MU', 'Mauritius', '230', ''],
  ['MA', 'Morocco', '212', '0'],
  ['MZ', 'Mozambique', '258', ''],
  ['NA', 'Namibia', '264', '0'],
  ['NE', 'Niger', '227', ''],
  ['NG', 'Nigeria', '234', '0'],
  ['RW', 'Rwanda', '250', '0'],
  ['ST', 'São Tomé and Príncipe', '239', ''],
  ['SN', 'Senegal', '221', ''],
  ['SC', 'Seychelles', '248', ''],
  ['SL', 'Sierra Leone', '232', '0'],
  ['SO', 'Somalia', '252', '0'],
  ['ZA', 'South Africa', '27', '0'],
  ['SS', 'South Sudan', '211', '0'],
  ['SD', 'Sudan', '249', '0'],
  ['TZ', 'Tanzania', '255', '0'],
  ['TG', 'Togo', '228', ''],
  ['TN', 'Tunisia', '216', ''],
  ['UG', 'Uganda', '256', '0'],
  ['ZM', 'Zambia', '260', '0'],
  ['ZW', 'Zimbabwe', '263', '0'],
  ['AG', 'Antigua and Barbuda', '1', ''],
  ['AR', 'Argentina', '54', '0'],
  ['BS', 'Bahamas', '1', ''],
  ['BB', 'Barbados', '1', ''],
  ['BZ', 'Belize', '501', ''],
  ['BO', 'Bolivia', '591', '0'],
  ['BR', 'Brazil', '55', '0'],
  ['CA', 'Canada', '1', ''],
  ['CL', 'Chile', '56', ''],
  ['CO', 'Colombia', '57', ''],
  ['CR', 'Costa Rica', '506', ''],
  ['CU', 'Cuba', '53', '0'],
  ['DM', 'Dominica', '1', ''],
  ['DO', 'Dominican Republic', '1', ''],
  ['EC', 'Ecuador', '593', '0'],
  ['SV', 'El Salvador', '503', ''],
  ['GD', 'Grenada', '1', ''],
  ['GT', 'Guatemala', '502', ''],
  ['GY', 'Guyana', '592', ''],
  ['HT', 'Haiti', '509', ''],
  ['HN', 'Honduras', '504', ''],
  ['JM', 'Jamaica', '1', ''],
  ['MX', 'Mexico', '52', ''],
  ['NI', 'Nicaragua', '505', ''],
  ['PA', 'Panama', '507', ''],
  ['PY', 'Paraguay', '595', '0'],
  ['PE', 'Peru', '51', '0'],
  ['KN', 'Saint Kitts and Nevis', '1', ''],
  ['LC', 'Saint Lucia', '1', ''],
  ['VC', 'Saint Vincent and the Grenadines', '1', ''],
  ['SR', 'Suriname', '597', ''],
  ['TT', 'Trinidad and Tobago', '1', ''],
  ['US', 'United States', '1', ''],
  ['UY', 'Uruguay', '598', '0'],
  ['VE', 'Venezuela', '58', '0'],
  ['AF', 'Afghanistan', '93', '0'],
  ['AM', 'Armenia', '374', '0'],
  ['AZ', 'Azerbaijan', '994', '0'],
  ['BH', 'Bahrain', '973', ''],
  ['BD', 'Bangladesh', '880', '0'],
  ['BT', 'Bhutan', '975', ''],
  ['BN', 'Brunei', '673', ''],
  ['KH', 'Cambodia', '855', '0'],
  ['CN', 'China', '86', '0'],
  ['CY', 'Cyprus', '357', ''],
  ['GE', 'Georgia', '995', '0'],
  ['IN', 'India', '91', '0'],
  ['ID', 'Indonesia', '62', '0'],
  ['IR', 'Iran', '98', '0'],
  ['IQ', 'Iraq', '964', '0'],
  ['IL', 'Israel', '972', '0'],
  ['JP', 'Japan', '81', '0'],
  ['JO', 'Jordan', '962', '0'],
  ['KZ', 'Kazakhstan', '7', '8'],
  ['KW', 'Kuwait', '965', ''],
  ['KG', 'Kyrgyzstan', '996', '0'],
  ['LA', 'Laos', '856', '0'],
  ['LB', 'Lebanon', '961', '0'],
  ['MY', 'Malaysia', '60', '0'],
  ['MV', 'Maldives', '960', ''],
  ['MN', 'Mongolia', '976', '0'],
  ['MM', 'Myanmar', '95', '0'],
  ['NP', 'Nepal', '977', '0'],
  ['KP', 'North Korea', '850', '0'],
  ['OM', 'Oman', '968', ''],
  ['PK', 'Pakistan', '92', '0'],
  ['PS', 'Palestine', '970', '0'],
  ['PH', 'Philippines', '63', '0'],
  ['QA', 'Qatar', '974', ''],
  ['SA', 'Saudi Arabia', '966', '0'],
  ['SG', 'Singapore', '65', ''],
  ['KR', 'South Korea', '82', '0'],
  ['LK', 'Sri Lanka', '94', '0'],
  ['SY', 'Syria', '963', '0'],
  ['TW', 'Taiwan', '886', '0'],
  ['TJ', 'Tajikistan', '992', '8'],
  ['TH', 'Thailand', '66', '0'],
  ['TL', 'Timor-Leste', '670', ''],
  ['TR', 'Türkiye', '90', '0'],
  ['TM', 'Turkmenistan', '993', '8'],
  ['AE', 'United Arab Emirates', '971', '0'],
  ['UZ', 'Uzbekistan', '998', '8'],
  ['VN', 'Vietnam', '84', '0'],
  ['YE', 'Yemen', '967', '0'],
  ['HK', 'Hong Kong', '852', ''],
  ['MO', 'Macau', '853', ''],
  ['AL', 'Albania', '355', '0'],
  ['AD', 'Andorra', '376', ''],
  ['AT', 'Austria', '43', '0'],
  ['BY', 'Belarus', '375', '8'],
  ['BE', 'Belgium', '32', '0'],
  ['BA', 'Bosnia and Herzegovina', '387', '0'],
  ['BG', 'Bulgaria', '359', '0'],
  ['HR', 'Croatia', '385', '0'],
  ['CZ', 'Czechia', '420', ''],
  ['DK', 'Denmark', '45', ''],
  ['EE', 'Estonia', '372', ''],
  ['FI', 'Finland', '358', '0'],
  ['FR', 'France', '33', '0'],
  ['DE', 'Germany', '49', '0'],
  ['GR', 'Greece', '30', ''],
  ['HU', 'Hungary', '36', '06'],
  ['IS', 'Iceland', '354', ''],
  ['IE', 'Ireland', '353', '0'],
  ['IT', 'Italy', '39', ''],
  ['XK', 'Kosovo', '383', '0'],
  ['LV', 'Latvia', '371', '8'],
  ['LI', 'Liechtenstein', '423', ''],
  ['LT', 'Lithuania', '370', '0|8'],
  ['LU', 'Luxembourg', '352', ''],
  ['MT', 'Malta', '356', ''],
  ['MD', 'Moldova', '373', '0'],
  ['MC', 'Monaco', '377', ''],
  ['ME', 'Montenegro', '382', '0'],
  ['NL', 'Netherlands', '31', '0'],
  ['MK', 'North Macedonia', '389', '0'],
  ['NO', 'Norway', '47', ''],
  ['PL', 'Poland', '48', ''],
  ['PT', 'Portugal', '351', ''],
  ['RO', 'Romania', '40', '0'],
  ['RU', 'Russia', '7', '8'],
  ['SM', 'San Marino', '378', ''],
  ['RS', 'Serbia', '381', '0'],
  ['SK', 'Slovakia', '421', '0'],
  ['SI', 'Slovenia', '386', '0'],
  ['ES', 'Spain', '34', ''],
  ['SE', 'Sweden', '46', '0'],
  ['CH', 'Switzerland', '41', '0'],
  ['UA', 'Ukraine', '380', '0'],
  ['GB', 'United Kingdom', '44', '0'],
  ['VA', 'Vatican City', '39', ''],
  ['AU', 'Australia', '61', '0'],
  ['FJ', 'Fiji', '679', ''],
  ['KI', 'Kiribati', '686', ''],
  ['MH', 'Marshall Islands', '692', ''],
  ['FM', 'Micronesia', '691', ''],
  ['NR', 'Nauru', '674', ''],
  ['NZ', 'New Zealand', '64', '0'],
  ['PW', 'Palau', '680', ''],
  ['PG', 'Papua New Guinea', '675', ''],
  ['WS', 'Samoa', '685', ''],
  ['SB', 'Solomon Islands', '677', ''],
  ['TO', 'Tonga', '676', ''],
  ['TV', 'Tuvalu', '688', ''],
  ['VU', 'Vanuatu', '678', ''],
  ['CK', 'Cook Islands', '682', ''],
  ['NU', 'Niue', '683', ''],
];

export const DEFAULT_PHONE_COUNTRY = 'NG';

export const PHONE_COUNTRIES: PhoneCountry[] = COUNTRY_DATA
  .map(([code, name, dial, trunks]) => ({
    code,
    name,
    dial,
    trunkPrefixes: trunks ? trunks.split('|').filter(Boolean) : [],
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const DIAL_MATCH_ORDER = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);

export interface NormalizedPhone {
  valid: boolean;
  country: PhoneCountry;
  countryCode: string;
  local: string;
  e164: string;
}

export function findPhoneCountry(code?: string): PhoneCountry {
  const clean = String(code || '').trim().toUpperCase();
  return PHONE_COUNTRIES.find((country) => country.code === clean)
    || PHONE_COUNTRIES.find((country) => country.code === DEFAULT_PHONE_COUNTRY)!;
}

export function phoneCountryFlag(code?: string): string {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '';
  return String.fromCodePoint(...clean.split('').map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

function stripTrunkPrefix(digits: string, country: PhoneCountry): string {
  const prefixes = [...country.trunkPrefixes].sort((a, b) => b.length - a.length);
  for (const prefix of prefixes) {
    if (prefix && digits.startsWith(prefix) && digits.length - prefix.length >= 5) {
      return digits.slice(prefix.length);
    }
  }
  return digits;
}

function invalidPhone(country: PhoneCountry, local = ''): NormalizedPhone {
  return { valid: false, country, countryCode: country.code, local, e164: '' };
}

function finalizePhone(country: PhoneCountry, localDigits: string): NormalizedPhone {
  const local = String(localDigits || '').replace(/\D/g, '');
  const totalDigits = country.dial.length + local.length;
  const valid = local.length >= 7 && totalDigits <= 15;
  return {
    valid,
    country,
    countryCode: country.code,
    local,
    e164: valid ? `+${country.dial}${local}` : '',
  };
}

function detectCountryFromDigits(digits: string): PhoneCountry | null {
  return DIAL_MATCH_ORDER.find((country) => digits.startsWith(country.dial)) || null;
}

export function normalizePhoneInput(rawValue: unknown, countryCode = DEFAULT_PHONE_COUNTRY): NormalizedPhone {
  const selected = findPhoneCountry(countryCode);
  const raw = String(rawValue ?? '').trim();
  if (!raw) return invalidPhone(selected);

  const hasPlus = raw.startsWith('+');
  let digits = raw.replace(/\D/g, '');
  if (!digits) return invalidPhone(selected);

  if (hasPlus || (digits.startsWith('00') && digits.length > 8)) {
    if (!hasPlus) digits = digits.slice(2);
    const detected = detectCountryFromDigits(digits);
    if (!detected) return invalidPhone(selected);
    const target = detected.dial === selected.dial ? selected : detected;
    const national = stripTrunkPrefix(digits.slice(target.dial.length), target);
    return finalizePhone(target, national);
  }

  let local = stripTrunkPrefix(digits, selected);
  if (digits.startsWith(selected.dial)) {
    const withoutDial = digits.slice(selected.dial.length);
    const national = stripTrunkPrefix(withoutDial, selected);
    const wouldOverflowE164 = local.length + selected.dial.length > 15;
    const northAmericanNational = selected.dial === '1' && digits.length === 11 && digits.startsWith('1');
    if (national.length >= 7 && (wouldOverflowE164 || northAmericanNational)) {
      local = national;
    }
  }
  return finalizePhone(selected, local);
}

export function parseStoredPhone(rawValue: unknown, countryCode = DEFAULT_PHONE_COUNTRY): { countryCode: string; local: string } {
  const selected = findPhoneCountry(countryCode);
  const raw = String(rawValue ?? '').trim();
  if (!raw) return { countryCode: selected.code, local: '' };
  const normalized = normalizePhoneInput(raw, selected.code);
  if (normalized.valid) return { countryCode: normalized.countryCode, local: normalized.local };
  return { countryCode: selected.code, local: raw };
}
