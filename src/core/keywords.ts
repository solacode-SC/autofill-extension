/**
 * Multilingual keyword dictionaries (English, French, Arabic) and text normalization
 * for AutoFill AI's field matching engine.
 */

export function normalizeText(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    // Strip Latin combining accents
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Strip Arabic diacritics (tashkeel) and tatweel
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    // Normalize Arabic letter variants
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    // Replace separators with spaces
    .replace(/[_\-./\\:*()[\]{}?,;!|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const AUTOCOMPLETE_MAP: Record<string, string> = {
  'given-name': 'personal.firstName',
  'additional-name': 'personal.firstName',
  'family-name': 'personal.lastName',
  name: 'personal.fullName',
  email: 'personal.email',
  tel: 'personal.phone',
  'tel-national': 'phone.local',
  'tel-local': 'phone.local',
  'tel-country-code': 'phone.countryCode',
  bday: 'personal.dateOfBirth',
  'bday-day': 'date.day',
  'bday-month': 'date.month',
  'bday-year': 'date.year',
  sex: 'personal.gender',
  'street-address': 'address.line1',
  'address-line1': 'address.line1',
  'address-line2': 'address.line2',
  'address-level2': 'address.city',
  'address-level1': 'address.region',
  'postal-code': 'address.postalCode',
  country: 'address.country',
  'country-name': 'address.country',
  organization: 'experience.current.company',
  'organization-title': 'experience.current.title',
  url: 'links.website',
};

export interface KeywordEntry {
  path: string;
  keywords: string[];
  inputTypes?: string[];
}

export const FIELD_KEYWORDS: KeywordEntry[] = [
  {
    path: 'personal.firstName',
    keywords: [
      'first name',
      'firstname',
      'given name',
      'forename',
      'fname',
      'prenom',
      'prénom',
      'الاسم الاول',
      'الاسم الشخصي',
    ],
  },
  {
    path: 'personal.lastName',
    keywords: [
      'last name',
      'lastname',
      'family name',
      'surname',
      'lname',
      'nom de famille',
      'nom',
      'الاسم الاخير',
      'الاسم العائلي',
      'اللقب',
      'اسم العائلة',
    ],
  },
  {
    path: 'personal.fullName',
    keywords: [
      'full name',
      'fullname',
      'your name',
      'complete name',
      'candidate name',
      'applicant name',
      'nom complet',
      'nom et prenom',
      'prenom et nom',
      'الاسم الكامل',
      'الاسم الثلاثي',
      'الاسم',
    ],
  },
  {
    path: 'personal.email',
    inputTypes: ['email'],
    keywords: [
      'email',
      'e mail',
      'email address',
      'mail',
      'courriel',
      'adresse email',
      'adresse mail',
      'البريد الالكتروني',
      'الايميل',
      'بريد الكتروني',
    ],
  },
  {
    path: 'phone.countryCode',
    keywords: [
      'country code',
      'dial code',
      'calling code',
      'phone code',
      'phone prefix',
      'indicatif',
      'code pays',
      'رمز الدولة',
      'مفتاح الدولة',
    ],
  },
  {
    path: 'phone.local',
    keywords: [
      'phone local',
      'local phone',
      'national number',
      'subscriber number',
      'numero local',
    ],
  },
  {
    path: 'personal.phone',
    inputTypes: ['tel'],
    keywords: [
      'phone',
      'phone number',
      'telephone',
      'mobile',
      'cell',
      'cellphone',
      'tel',
      'numero de telephone',
      'téléphone',
      'portable',
      'gsm',
      'رقم الهاتف',
      'الهاتف',
      'الجوال',
      'رقم الجوال',
      'الموبايل',
    ],
  },
  {
    path: 'date.day',
    keywords: [
      'birth day',
      'day of birth',
      'dob day',
      'bday day',
      'jour de naissance',
      'jour',
      'يوم الميلاد',
      'اليوم',
    ],
  },
  {
    path: 'date.month',
    keywords: [
      'birth month',
      'month of birth',
      'dob month',
      'bday month',
      'mois de naissance',
      'mois',
      'شهر الميلاد',
      'الشهر',
    ],
  },
  {
    path: 'date.year',
    keywords: [
      'birth year',
      'year of birth',
      'dob year',
      'bday year',
      'annee de naissance',
      'année de naissance',
      'annee',
      'سنة الميلاد',
      'السنة',
    ],
  },
  {
    path: 'personal.dateOfBirth',
    inputTypes: ['date'],
    keywords: [
      'date of birth',
      'birth date',
      'birthdate',
      'birthday',
      'dob',
      'date de naissance',
      'naissance',
      'تاريخ الميلاد',
      'تاريخ الازدياد',
    ],
  },
  {
    path: 'personal.nationality',
    keywords: [
      'nationality',
      'citizenship',
      'nationalite',
      'nationalité',
      'citoyennete',
      'الجنسية',
    ],
  },
  {
    path: 'personal.gender',
    keywords: [
      'gender',
      'sex',
      'civility',
      'salutation',
      'sexe',
      'genre',
      'civilite',
      'الجنس',
      'النوع',
    ],
  },
  {
    path: 'address.line1',
    keywords: [
      'address',
      'address line 1',
      'address 1',
      'street address',
      'street',
      'adresse',
      'adresse ligne 1',
      'rue',
      'العنوان',
      'عنوان السكن',
      'الشارع',
    ],
  },
  {
    path: 'address.line2',
    keywords: [
      'address line 2',
      'address 2',
      'apartment',
      'apt',
      'suite',
      'unit',
      'complement d adresse',
      'batiment',
      'appartement',
      'العنوان 2',
      'الشقة',
    ],
  },
  {
    path: 'address.city',
    keywords: ['city', 'town', 'locality', 'ville', 'commune', 'المدينة', 'البلدة'],
  },
  {
    path: 'address.region',
    keywords: [
      'state',
      'province',
      'region',
      'county',
      'department',
      'departement',
      'wilaya',
      'المنطقة',
      'الولاية',
      'المحافظة',
    ],
  },
  {
    path: 'address.postalCode',
    keywords: [
      'postal code',
      'zip',
      'zip code',
      'zipcode',
      'postcode',
      'code postal',
      'الرمز البريدي',
    ],
  },
  {
    path: 'address.country',
    keywords: ['country', 'pays', 'البلد', 'الدولة'],
  },
  {
    path: 'links.linkedin',
    keywords: ['linkedin', 'linkedin url', 'linkedin profile', 'profil linkedin', 'لينكد ان'],
  },
  {
    path: 'links.github',
    keywords: ['github', 'github url', 'github profile', 'git hub', 'جيت هاب'],
  },
  {
    path: 'links.portfolio',
    keywords: ['portfolio', 'portfolio url', 'work samples', 'معرض الاعمال'],
  },
  {
    path: 'links.website',
    inputTypes: ['url'],
    keywords: [
      'website',
      'personal website',
      'web site',
      'homepage',
      'site web',
      'site personnel',
      'الموقع الالكتروني',
      'موقع شخصي',
    ],
  },
  {
    path: 'experience.current.company',
    keywords: [
      'company',
      'current company',
      'employer',
      'organization',
      'organisation',
      'entreprise',
      'societe',
      'employeur',
      'الشركة',
      'جهة العمل',
    ],
  },
  {
    path: 'experience.current.title',
    keywords: [
      'job title',
      'current title',
      'position',
      'role',
      'occupation',
      'poste',
      'intitule du poste',
      'fonction',
      'المسمى الوظيفي',
      'الوظيفة',
    ],
  },
  {
    path: 'education.0.school',
    keywords: [
      'school',
      'university',
      'college',
      'institution',
      'alma mater',
      'ecole',
      'universite',
      'etablissement',
      'الجامعة',
      'المدرسة',
      'المعهد',
    ],
  },
  {
    path: 'education.0.degree',
    keywords: [
      'degree',
      'qualification',
      'education level',
      'diploma',
      'diplome',
      'niveau d etudes',
      'الشهادة',
      'الدرجة العلمية',
      'المؤهل العلمي',
    ],
  },
  {
    path: 'education.0.field',
    keywords: [
      'field of study',
      'major',
      'specialization',
      'discipline',
      'specialite',
      'filiere',
      'domaine d etudes',
      'التخصص',
      'مجال الدراسة',
    ],
  },
  {
    path: 'skills',
    keywords: ['skills', 'technical skills', 'competences', 'compétences', 'المهارات'],
  },
  {
    path: 'summary',
    keywords: [
      'summary',
      'bio',
      'about yourself',
      'about me',
      'professional summary',
      'presentation',
      'a propos',
      'نبذة عنك',
      'ملخص مهني',
    ],
  },
];

export const CONSENT_CHECKBOX_KEYWORDS = [
  'agree',
  'terms',
  'conditions',
  'privacy',
  'policy',
  'consent',
  'gdpr',
  'rgpd',
  'newsletter',
  'subscribe',
  'marketing',
  'accept',
  'j accepte',
  'confidentialite',
  'أوافق',
  'اوافق',
  'الشروط',
  'الخصوصية',
  'الخصوصيه',
];

export const MONTH_NAMES: Record<number, string[]> = {
  1: ['1', '01', 'jan', 'january', 'janvier', 'يناير', 'كانون الثاني'],
  2: ['2', '02', 'feb', 'february', 'fevrier', 'février', 'فبراير', 'شباط'],
  3: ['3', '03', 'mar', 'march', 'mars', 'مارس', 'آذار'],
  4: ['4', '04', 'apr', 'april', 'avril', 'ابريل', 'أبريل', 'نيسان'],
  5: ['5', '05', 'may', 'mai', 'مايو', 'أيار'],
  6: ['6', '06', 'jun', 'june', 'juin', 'يونيو', 'حزيران'],
  7: ['7', '07', 'jul', 'july', 'juillet', 'يوليو', 'تموز'],
  8: ['8', '08', 'aug', 'august', 'aout', 'août', 'اغسطس', 'أغسطس', 'آب'],
  9: ['9', '09', 'sep', 'sept', 'september', 'septembre', 'سبتمبر', 'أيلول'],
  10: ['10', 'oct', 'october', 'octobre', 'اكتوبر', 'أكتوبر', 'تشرين الأول'],
  11: ['11', 'nov', 'november', 'novembre', 'نوفمبر', 'تشرين الثاني'],
  12: ['12', 'dec', 'december', 'decembre', 'décembre', 'ديسمبر', 'كانون الأول'],
};

export const GENDER_ALIASES: Record<string, string[]> = {
  male: ['male', 'man', 'm', 'mr', 'homme', 'masculin', 'monsieur', 'ذكر', 'رجل'],
  female: ['female', 'woman', 'f', 'ms', 'mrs', 'femme', 'feminin', 'madame', 'انثي', 'انثى', 'امرأة'],
  other: ['other', 'non-binary', 'nonbinary', 'autre', 'اخر', 'أخرى'],
};

export const COUNTRY_ALIASES: Record<string, string[]> = {
  us: ['us', 'usa', 'united states', 'united states of america', 'etats unis', 'الولايات المتحدة'],
  uk: ['uk', 'gb', 'united kingdom', 'great britain', 'royaume uni', 'المملكة المتحدة'],
  fr: ['fr', 'fra', 'france', 'فرنسا'],
  ca: ['ca', 'can', 'canada', 'كندا'],
  de: ['de', 'deu', 'germany', 'allemagne', 'المانيا'],
  ma: ['ma', 'mar', 'morocco', 'maroc', 'المغرب'],
  dz: ['dz', 'dza', 'algeria', 'algerie', 'الجزائر'],
  tn: ['tn', 'tun', 'tunisia', 'tunisie', 'تونس'],
  eg: ['eg', 'egy', 'egypt', 'egypte', 'مصر'],
  sa: ['sa', 'sau', 'saudi arabia', 'arabie saoudite', 'السعودية'],
  ae: ['ae', 'are', 'uae', 'united arab emirates', 'emirats', 'الامارات'],
  es: ['es', 'esp', 'spain', 'espagne', 'اسبانيا'],
  it: ['it', 'ita', 'italy', 'italie', 'ايطاليا'],
  ch: ['ch', 'che', 'switzerland', 'suisse', 'سويسرا'],
  be: ['be', 'bel', 'belgium', 'belgique', 'بلجيكا'],
};

export const DEGREE_ALIASES: Record<string, string[]> = {
  bachelor: ['bachelor', 'bs', 'bsc', 'ba', 'licence', 'b.s.', 'b.a.', 'بكالوريوس', 'اجازة'],
  master: ['master', 'ms', 'msc', 'ma', 'mba', 'm.s.', 'ingenieur', 'ماجستير', 'ماستر'],
  phd: ['phd', 'ph.d', 'doctorate', 'doctorat', 'دكتوراه'],
  associate: ['associate', 'dut', 'bts', 'deug', 'دبلوم'],
  highschool: ['high school', 'baccalaureat', 'bac', 'ثانوية'],
};
