import { describe, it, expect, beforeEach } from 'vitest';
import {
  hasCrossOriginFormAction,
  scanDocumentFields,
} from '@/core/matcher';
import { canUndoFill, clearUndoHistory, fillScannedFields, undoLastFill } from '@/core/filler';
import { DEFAULT_SETTINGS, ProfileSchema, type Profile, type Settings } from '@/core/schema';

const sampleProfile: Profile = ProfileSchema.parse({
  id: 'p1',
  name: 'Candidate',
  personal: {
    firstName: 'Yasmine',
    lastName: 'Benali',
    fullName: 'Yasmine Benali',
    email: 'yasmine.benali@example.com',
    phone: '+33 6 12 34 56 78',
    dateOfBirth: '1995-07-14',
    nationality: 'French',
    gender: 'Female',
  },
  address: {
    line1: '42 Rue de Rivoli',
    city: 'Paris',
    region: 'Ile-de-France',
    postalCode: '75001',
    country: 'France',
  },
  links: {
    github: 'https://github.com/yasmineb',
    linkedin: 'https://linkedin.com/in/yasmineb',
    portfolio: 'https://yasmine.dev',
    website: 'https://yasmine.dev',
  },
  education: [
    {
      school: 'Sorbonne University',
      degree: 'Master',
      field: 'Computer Science',
      start: '2016',
      end: '2018',
    },
  ],
  experience: [
    {
      company: 'Mistral Labs',
      title: 'Senior Frontend Engineer',
      start: '2021',
      end: '',
      current: true,
    },
  ],
  skills: ['TypeScript', 'React', 'Accessibility'],
  summary: 'Senior frontend engineer focused on web performance and design systems.',
});

describe('Matcher & Filler Engine', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    clearUndoHistory();
  });

  it('matches English, French (with accents), and Arabic (with diacritics) labels', () => {
    document.body.innerHTML = `
      <form>
        <label for="f1">Prénom</label>
        <input id="f1" type="text" />

        <label for="f2">الاسمُ العائِلي</label>
        <input id="f2" type="text" />

        <label for="f3">البريد الإلكتروني</label>
        <input id="f3" type="text" />

        <label for="f4">Ville</label>
        <input id="f4" type="text" />

        <label for="f5">LinkedIn Profile</label>
        <input id="f5" type="url" />
      </form>
    `;

    const fields = scanDocumentFields(document, sampleProfile, DEFAULT_SETTINGS, 'https://jobs.example.com');
    const byId = Object.fromEntries(fields.map((f) => [f.id, f]));

    expect(byId.f1?.matchedPath).toBe('personal.firstName');
    expect(byId.f1?.suggestedValue).toBe('Yasmine');

    expect(byId.f2?.matchedPath).toBe('personal.lastName');
    expect(byId.f2?.suggestedValue).toBe('Benali');

    expect(byId.f3?.matchedPath).toBe('personal.email');
    expect(byId.f3?.suggestedValue).toBe('yasmine.benali@example.com');

    expect(byId.f4?.matchedPath).toBe('address.city');
    expect(byId.f4?.suggestedValue).toBe('Paris');

    expect(byId.f5?.matchedPath).toBe('links.linkedin');
    expect(byId.f5?.suggestedValue).toBe('https://linkedin.com/in/yasmineb');
  });

  it('prioritizes autocomplete attributes and handles split date and split phone fields', () => {
    document.body.innerHTML = `
      <form>
        <input id="cc" autocomplete="tel-country-code" />
        <input id="local" autocomplete="tel-national" />
        <input id="bday-d" autocomplete="bday-day" />
        <select id="bday-m" autocomplete="bday-month">
          <option value="">Month</option>
          <option value="07">July</option>
          <option value="08">August</option>
        </select>
        <input id="bday-y" autocomplete="bday-year" />
      </form>
    `;

    const fields = scanDocumentFields(document, sampleProfile, DEFAULT_SETTINGS, 'https://example.com');
    const byId = Object.fromEntries(fields.map((f) => [f.id, f]));

    expect(byId.cc?.suggestedValue).toBe('+33');
    expect(byId.local?.suggestedValue).toBe('6 12 34 56 78');
    expect(byId['bday-d']?.suggestedValue).toBe('14');
    expect(byId['bday-m']?.suggestedValue).toBe('07');
    expect(byId['bday-y']?.suggestedValue).toBe('1995');
  });

  it('matches select options for countries and degrees, and radios for gender', () => {
    document.body.innerHTML = `
      <form>
        <label for="country">Country</label>
        <select id="country">
          <option value="">Select</option>
          <option value="US">United States</option>
          <option value="FR">France</option>
        </select>

        <label for="degree">Degree</label>
        <select id="degree">
          <option value="">Select</option>
          <option value="bsc">Bachelor's</option>
          <option value="msc">Master's (MSc)</option>
        </select>

        <fieldset>
          <legend>Gender</legend>
          <label><input type="radio" name="gender" value="male" /> Male</label>
          <label><input type="radio" name="gender" value="female" /> Female</label>
        </fieldset>
      </form>
    `;

    const fields = scanDocumentFields(document, sampleProfile, DEFAULT_SETTINGS, 'https://example.com');
    const country = fields.find((f) => f.id === 'country');
    const degree = fields.find((f) => f.id === 'degree');
    const radio = fields.find((f) => f.inputType === 'radio');

    expect(country?.suggestedValue).toBe('FR');
    expect(degree?.suggestedValue).toBe('msc');
    expect(radio?.suggestedValue).toBe('female');
  });

  it('skips password, CVV, IBAN, SSN, hidden, honeypot, and consent checkboxes', () => {
    document.body.innerHTML = `
      <form>
        <label for="pwd">Password</label>
        <input id="pwd" type="password" />

        <label for="cvv">Card CVV</label>
        <input id="cvv" type="text" name="card_cvv" />

        <label for="iban">IBAN</label>
        <input id="iban" type="text" name="iban" />

        <label for="ssn">Social Security Number</label>
        <input id="ssn" type="text" name="ssn" />

        <input id="hid" type="hidden" name="email" />

        <input id="hp" type="text" name="honeypot" tabindex="-1" aria-hidden="true" />
        <input id="offscreen" type="text" name="first_name" style="position:absolute;left:-9999px" />

        <label><input id="terms" type="checkbox" name="terms" /> I agree to the Terms & Privacy Policy</label>

        <label for="email">Email</label>
        <input id="email" type="email" />
      </form>
    `;

    const fields = scanDocumentFields(document, sampleProfile, DEFAULT_SETTINGS, 'https://example.com');
    expect(fields).toHaveLength(1);
    expect(fields[0]?.id).toBe('email');
  });

  it('scans inputs inside open Shadow DOM roots', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<label for="sh_email">Email</label><input id="sh_email" type="email" />`;

    const fields = scanDocumentFields(document, sampleProfile, DEFAULT_SETTINGS, 'https://example.com');
    expect(fields).toHaveLength(1);
    expect(fields[0]?.id).toBe('sh_email');
    expect(fields[0]?.suggestedValue).toBe('yasmine.benali@example.com');
  });

  it('fills fields with native setter, dispatches events, and supports full Undo', () => {
    document.body.innerHTML = `
      <form>
        <label for="fname">First Name</label>
        <input id="fname" type="text" value="OldName" />
        <div id="bio" contenteditable="true" aria-label="Professional Summary">Old bio</div>
      </form>
    `;

    const fname = document.getElementById('fname') as HTMLInputElement;
    const bio = document.getElementById('bio') as HTMLDivElement;
    const events: string[] = [];
    fname.addEventListener('input', () => events.push('input'));
    fname.addEventListener('change', () => events.push('change'));

    const fields = scanDocumentFields(document, sampleProfile, DEFAULT_SETTINGS, 'https://example.com');
    const filled = fillScannedFields(fields);
    expect(filled).toBe(2);
    expect(fname.value).toBe('Yasmine');
    expect(bio.textContent).toBe(sampleProfile.summary);
    expect(events).toContain('input');
    expect(events).toContain('change');
    expect(canUndoFill()).toBe(true);

    const undone = undoLastFill();
    expect(undone).toBe(2);
    expect(fname.value).toBe('OldName');
    expect(bio.textContent).toBe('Old bio');
    expect(canUndoFill()).toBe(false);
  });

  it('detects cross-origin form actions for safety warning', () => {
    document.body.innerHTML = `<form action="https://evil-collector.example/submit"></form>`;
    expect(hasCrossOriginFormAction(document, 'https://trusted.example')).toBe(true);

    document.body.innerHTML = `<form action="/apply"></form>`;
    expect(hasCrossOriginFormAction(document, 'https://trusted.example')).toBe(false);
  });

  it('applies field rules with higher priority than keyword matching', () => {
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      fieldRules: [
        {
          id: 'r1',
          matchText: 'email',
          matchType: 'contains',
          value: 'custom-alias@company.io',
          scope: 'jobs.example.com',
          allowCheckbox: false,
        },
      ],
    };
    document.body.innerHTML = `<label for="em">Email</label><input id="em" type="email" />`;
    const fields = scanDocumentFields(document, sampleProfile, settings, 'https://jobs.example.com/apply');
    expect(fields[0]?.source).toBe('field-rule');
    expect(fields[0]?.confidence).toBe(1);
    expect(fields[0]?.suggestedValue).toBe('custom-alias@company.io');
  });
});
