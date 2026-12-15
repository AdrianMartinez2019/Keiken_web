import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { track } from '../analytics';
import { submitContact, type ContactFields as Fields } from '../content/contact';
import { categories } from '../content/projects';
import { site } from '../content/site';
import { useT } from '../i18n/I18nProvider';
import { ClientMarquee } from './home/ClientMarquee';
import { HowItWorks } from './home/HowItWorks';
import s from './Pages.module.css';

type Errors = Partial<Record<keyof Fields, string>>;
type Status = 'idle' | 'sending' | 'sent' | 'mailto' | 'error';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Validate instead of using maxLength, which silently cuts off pasted text.
const FIELD_LIMITS = { name: 120, company: 160, email: 200, type: 80, message: 5000 };
const fields = Object.keys(FIELD_LIMITS) as (keyof Fields)[];

export default function Contact() {
  const t = useT();
  const [values, setValues] = useState<Fields>({ name: '', company: '', email: '', type: '', message: '' });
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const formRef = useRef<HTMLFormElement>(null);
  /** Honeypot: humans never see or fill this; bots that do are silently ignored. */
  const trap = useRef<HTMLInputElement>(null);

  const validate = (v: Fields): Errors => {
    const e: Errors = {};
    if (!v.name.trim()) e.name = t.contact.required;
    if (!v.email.trim()) e.email = t.contact.required;
    else if (!EMAIL.test(v.email.trim())) e.email = t.contact.invalidEmail;
    if (!v.message.trim()) e.message = t.contact.required;
    for (const key of fields) {
      if (v[key].length > FIELD_LIMITS[key]) e[key] = t.contact.tooLong.replace('{count}', String(FIELD_LIMITS[key]));
    }
    return e;
  };

  // Recalculate shown errors when either the fields or the language change.
  const errors: Errors = attempted ? validate(values) : {};

  const set = (k: keyof Fields) => (e: { target: { value: string } }) => {
    setValues({ ...values, [k]: e.target.value });
    if (status === 'mailto') setStatus('idle');
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setAttempted(true);
    const first = fields.find((k) => found[k]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    if (trap.current?.value) {
      setStatus('sent');
      return;
    }
    setStatus('sending');
    try {
      const result = await submitContact(values, t);
      setStatus(result);
      track(result === 'sent' ? 'Contact sent' : 'Contact via email app', { type: values.type });
    } catch {
      setStatus('error');
    }
  };

  const err = (k: keyof Errors) =>
    errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `${k}-error` } : { 'aria-invalid': false as const };

  return (
    <>
      <section className={s.contact} data-section={t.contact.title}>
        <div className={s.contactInfo}>
          <h1 className={s.contactTitle}>{t.contact.title}</h1>
          <a href={`mailto:${site.email}`} className={s.bigLink}>
            {site.email}
          </a>
          <a href={site.phoneHref} className={s.bigLink}>
            {site.phone}
          </a>
          <p className={s.fieldLabel} style={{ fontSize: 12, letterSpacing: '.14em' }}>
            {t.contact.based}
          </p>
          {site.bookingHref && (
            <a href={site.bookingHref} className={s.book} target="_blank" rel="noopener" data-book>
              {t.contact.book}
            </a>
          )}
        </div>

        {status === 'sent' ? (
          <p className={s.sent} role="status">
            {t.contact.sent}
          </p>
        ) : (
          <form ref={formRef} className={s.form} onSubmit={onSubmit} noValidate>
            <div className={s.trap} aria-hidden="true">
              <label>
                Website
                <input ref={trap} name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
              </label>
            </div>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.contact.name} *</span>
              <input className={s.input} name="name" autoComplete="name" required placeholder={t.contact.namePlaceholder} value={values.name} onChange={set('name')} {...err('name')} />
              {errors.name && <span id="name-error" className={s.error}>{errors.name}</span>}
            </label>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.contact.company}</span>
              <input className={s.input} name="company" autoComplete="organization" placeholder={t.contact.companyPlaceholder} value={values.company} onChange={set('company')} {...err('company')} />
              {errors.company && <span id="company-error" className={s.error}>{errors.company}</span>}
            </label>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.contact.email} *</span>
              <input className={s.input} name="email" type="email" autoComplete="email" inputMode="email" required placeholder={t.contact.emailPlaceholder} value={values.email} onChange={set('email')} {...err('email')} />
              {errors.email && <span id="email-error" className={s.error}>{errors.email}</span>}
            </label>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.contact.type}</span>
              {/* Optional: an empty choice, so enquiries aren't mislabelled by a preselected type. */}
              <select className={s.input} name="type" value={values.type} onChange={set('type')} data-empty={values.type === ''} {...err('type')}>
                <option value="">{t.contact.typeChoose}</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.label}>{t.categories[c.label]}</option>
                ))}
                <option value="Other / not sure">{t.contact.typeOther}</option>
              </select>
              {errors.type && <span id="type-error" className={s.error}>{errors.type}</span>}
            </label>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.contact.message} *</span>
              <textarea className={s.input} name="message" rows={4} required placeholder={t.contact.messagePlaceholder} value={values.message} onChange={set('message')} {...err('message')} />
              {errors.message && <span id="message-error" className={s.error}>{errors.message}</span>}
            </label>
            {status === 'mailto' && (
              <div>
                <p role="status" aria-describedby="manual-email">{t.contact.mailto}</p>
                <p className={s.privacyNote} id="manual-email">
                  {t.contact.manualEmail}{' '}
                  <a className={s.privacyLink} href={`mailto:${site.email}`}>{site.email}</a>.
                </p>
              </div>
            )}
            {status === 'error' && (
              <p className={s.error} role="alert">
                {t.contact.failed}{' '}
                <a href={`mailto:${site.email}`} className={s.errorLink}>
                  {site.email}
                </a>
              </p>
            )}
            <button type="submit" className={s.send} disabled={status === 'sending'} aria-busy={status === 'sending'}>
              {status === 'sending' ? t.contact.sending : t.contact.send}
            </button>
            <p className={s.privacyNote}>
              {t.contact.privacyNote}{' '}
              <Link to="/privacy" className={s.privacyLink}>
                {t.contact.privacyLink}
              </Link>
            </p>
          </form>
        )}
      </section>
      {/* What happens after you hit send, then who we've made it for. */}
      <HowItWorks />
      <ClientMarquee />
    </>
  );
}
