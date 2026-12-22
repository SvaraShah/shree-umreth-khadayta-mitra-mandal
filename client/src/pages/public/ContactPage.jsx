import { useState } from 'react';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { siteSettings } from '../../data/content/mandalContent.js';
import {
  INITIAL_ENQUIRY_VALUES,
  IS_ENQUIRY_API_ENABLED,
  validateEnquiryForm,
} from '../../services/enquiryService.js';
import { cn } from '../../utils/cn.js';

export default function ContactPage() {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();
  const [values, setValues] = useState(INITIAL_ENQUIRY_VALUES);
  const [errors, setErrors] = useState({});
  const [validationState, setValidationState] = useState('idle');

  const address = resolveField(siteSettings.contact.address);
  const phone = resolveField(siteSettings.contact.phone);
  const email = resolveField(siteSettings.contact.email);
  const officeHours = resolveField(siteSettings.contact.officeHours);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (validationState !== 'idle') {
      setValidationState('idle');
    }
  };

  const handleValidateOrSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateEnquiryForm(values, t);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setValidationState('invalid');
      return;
    }

    setValidationState('valid_pending_api');
  };

  const inputBaseClass =
    'mt-1.5 w-full border border-bronze/35 bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/50 focus:border-bronze focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bronze';

  return (
    <>
      <PageBanner
        title={t('contact.title')}
        subtitle={t('contact.subtitle')}
        backgroundImage={siteSettings.bannerImages.diyas}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('contact.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Official Contact Details & Map */}
            <div className="space-y-6 lg:col-span-5">
              <SectionHeading
                title={t('contact.getInTouchTitle')}
                description={t('contact.getInTouchDescription')}
                lang={language}
              />

              <Card variant="sandstone" padding="md">
                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                      {t('contact.addressLabel')}
                    </dt>
                    <dd className="mt-1 text-charcoal/90" lang={address.resolvedLang}>
                      {address.text}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                      {t('contact.phoneLabel')}
                    </dt>
                    <dd className="mt-1 text-charcoal/90" lang={phone.resolvedLang}>
                      {phone.text}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                      {t('contact.emailLabel')}
                    </dt>
                    <dd className="mt-1 text-charcoal/90" lang={email.resolvedLang}>
                      {email.text}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-bronze">
                      {t('contact.timingsLabel')}
                    </dt>
                    <dd className="mt-1 text-charcoal/90" lang={officeHours.resolvedLang}>
                      {officeHours.text}
                    </dd>
                  </div>
                </dl>
              </Card>

              <Card variant="default" padding="md" className="space-y-2">
                <h2 className="text-base font-semibold text-charcoal">
                  {t('contact.socialLabel')}
                </h2>
                {siteSettings.contact.socialLinks.length > 0 ? (
                  <ul className="flex flex-wrap gap-3 text-sm">
                    {siteSettings.contact.socialLinks.map((social) => (
                      <li key={social.label}>
                        <a
                          href={social.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-bronze underline underline-offset-4 hover:text-charcoal"
                        >
                          {social.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-charcoal/75">{t('common.contentRequired')}</p>
                )}
              </Card>

              <Card variant="subtle" padding="md" className="space-y-3">
                <h2 className="text-base font-semibold text-charcoal">
                  {t('contact.mapTitle')}
                </h2>
                {siteSettings.contact.googleMapsUrl ? (
                  <a
                    href={siteSettings.contact.googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-sm font-medium text-bronze underline underline-offset-4 hover:text-charcoal"
                  >
                    {t('contact.mapTitle')} &rarr;
                  </a>
                ) : (
                  <div className="flex flex-col items-center justify-center border border-bronze/25 bg-sandstone/35 px-4 py-7 text-center">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="mb-2 h-6 w-6 text-bronze"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <path d="M12 21s-6-5.25-6-10a6 6 0 1 1 12 0c0 4.75-6 10-6 10Z" />
                      <circle cx="12" cy="11" r="2.2" />
                    </svg>
                    <p className="text-sm text-charcoal/80">{t('contact.mapPending')}</p>
                  </div>
                )}
              </Card>
            </div>

            {/* Enquiry Form */}
            <div className="lg:col-span-7">
              <div className="glass-panel p-6 sm:p-8">
                <SectionHeading
                  title={t('contact.formTitle')}
                  description={t('contact.formDescription')}
                  lang={language}
                />

                <div className="mt-5">
                  <StatusState
                    variant="info"
                    title={t('contact.pendingBackendNoticeTitle')}
                    message={t('contact.pendingBackendNoticeBody')}
                    lang={language}
                  />
                </div>

                <form
                  noValidate
                  onSubmit={handleValidateOrSubmit}
                  className="mt-6 space-y-4"
                >
                  {validationState === 'invalid' && (
                    <div
                      role="alert"
                      className="border border-bronze bg-ivory p-3 text-sm font-medium text-charcoal"
                    >
                      {t('contact.errors.formSummary')}
                    </div>
                  )}

                  {validationState === 'valid_pending_api' && (
                    <div
                      role="status"
                      className="border border-bronze bg-sandstone/60 p-3 text-sm text-charcoal"
                    >
                      {t('contact.validationSuccessNotice')}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="enquiry-fullName" className="block text-xs font-medium text-charcoal">
                        {t('contact.fields.fullName')} *
                      </label>
                      <input
                        id="enquiry-fullName"
                        name="fullName"
                        type="text"
                        value={values.fullName}
                        onChange={handleChange}
                        placeholder={t('contact.fields.fullNamePlaceholder')}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'error-fullName' : undefined}
                        className={cn(inputBaseClass, errors.fullName && 'border-charcoal')}
                      />
                      {errors.fullName && (
                        <p id="error-fullName" className="mt-1 text-xs font-medium text-charcoal">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="enquiry-email" className="block text-xs font-medium text-charcoal">
                        {t('contact.fields.email')} *
                      </label>
                      <input
                        id="enquiry-email"
                        name="email"
                        type="email"
                        value={values.email}
                        onChange={handleChange}
                        placeholder={t('contact.fields.emailPlaceholder')}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'error-email' : undefined}
                        className={cn(inputBaseClass, errors.email && 'border-charcoal')}
                      />
                      {errors.email && (
                        <p id="error-email" className="mt-1 text-xs font-medium text-charcoal">
                          {errors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="enquiry-phone" className="block text-xs font-medium text-charcoal">
                        {t('contact.fields.phone')}
                      </label>
                      <input
                        id="enquiry-phone"
                        name="phone"
                        type="tel"
                        value={values.phone}
                        onChange={handleChange}
                        placeholder={t('contact.fields.phonePlaceholder')}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? 'error-phone' : undefined}
                        className={cn(inputBaseClass, errors.phone && 'border-charcoal')}
                      />
                      {errors.phone && (
                        <p id="error-phone" className="mt-1 text-xs font-medium text-charcoal">
                          {errors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="enquiry-subject" className="block text-xs font-medium text-charcoal">
                        {t('contact.fields.subject')} *
                      </label>
                      <input
                        id="enquiry-subject"
                        name="subject"
                        type="text"
                        value={values.subject}
                        onChange={handleChange}
                        placeholder={t('contact.fields.subjectPlaceholder')}
                        aria-invalid={Boolean(errors.subject)}
                        aria-describedby={errors.subject ? 'error-subject' : undefined}
                        className={cn(inputBaseClass, errors.subject && 'border-charcoal')}
                      />
                      {errors.subject && (
                        <p id="error-subject" className="mt-1 text-xs font-medium text-charcoal">
                          {errors.subject}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="enquiry-message" className="block text-xs font-medium text-charcoal">
                      {t('contact.fields.message')} *
                    </label>
                    <textarea
                      id="enquiry-message"
                      name="message"
                      rows={5}
                      value={values.message}
                      onChange={handleChange}
                      placeholder={t('contact.fields.messagePlaceholder')}
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={errors.message ? 'error-message' : undefined}
                      className={cn(inputBaseClass, errors.message && 'border-charcoal')}
                    />
                    {errors.message && (
                      <p id="error-message" className="mt-1 text-xs font-medium text-charcoal">
                        {errors.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Button type="submit" variant="outline" size="md">
                      {t('contact.validateOnlyLabel')}
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      disabled={!IS_ENQUIRY_API_ENABLED}
                      className="text-center leading-snug"
                    >
                      {t('contact.submitLabel')}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
