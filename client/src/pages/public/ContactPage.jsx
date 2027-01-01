import { useState } from 'react';
import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import {
  INITIAL_ENQUIRY_VALUES,
  submitEnquiry as defaultSubmitEnquiry,
  validateEnquiryForm,
} from '../../services/enquiryService.js';
import { cn } from '../../utils/cn.js';

export default function ContactPage({ onSubmitEnquiry = defaultSubmitEnquiry }) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings } = usePublicSite();
  const [values, setValues] = useState(INITIAL_ENQUIRY_VALUES);
  const [errors, setErrors] = useState({});
  const [submitState, setSubmitState] = useState('idle');
  const [serverFeedback, setServerFeedback] = useState(null);
  const [receiptId, setReceiptId] = useState(null);

  const address = resolveField(settings.contact.address);
  const phone = resolveField(settings.contact.phone);
  const email = resolveField(settings.contact.email);
  const officeHours = resolveField(settings.contact.officeHours);
  const isSubmitting = submitState === 'submitting';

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
    if (submitState === 'invalid' || submitState === 'error' || submitState === 'success') {
      setSubmitState('idle');
      setServerFeedback(null);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = validateEnquiryForm(values, t);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setSubmitState('invalid');
      setServerFeedback(null);
      return;
    }

    setSubmitState('submitting');
    setServerFeedback(null);

    try {
      const result = await onSubmitEnquiry(values);
      setReceiptId(result?.data?.enquiry?.id || null);
      setValues(INITIAL_ENQUIRY_VALUES);
      setErrors({});
      setSubmitState('success');
    } catch (error) {
      const status = error?.status;
      if (status === 429) {
        setServerFeedback(t('contact.errors.rateLimited'));
      } else if (status === 409) {
        setServerFeedback(t('contact.errors.duplicateEnquiry'));
      } else if (status === 400) {
        setServerFeedback(error?.message || t('contact.errors.formSummary'));
      } else {
        setServerFeedback(t('contact.errors.networkFailure'));
      }
      setSubmitState('error');
    }
  };

  const inputBaseClass = cn(
    'mt-1.5 w-full rounded-sm border border-bronze/35 bg-ivory px-3.5 py-2.5 text-sm text-charcoal placeholder:text-charcoal/50 focus:border-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy',
    isGujarati && 'font-gujarati-body'
  );

  return (
    <>
      <SeoHead
        title={t('contact.title')}
        description={t('contact.subtitle')}
        ogImageUrl={settings.bannerImages.diyas?.url || undefined}
      />
      <PageBanner
        title={t('contact.title')}
        subtitle={t('contact.subtitle')}
        backgroundImage={settings.bannerImages.diyas?.url}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('contact.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Verified Contact Details, Social Links, & Map */}
            <div className="space-y-6 lg:col-span-5">
              <SectionHeading
                eyebrow={t('home.contactSummary.eyebrow')}
                title={t('contact.getInTouchTitle')}
                description={t('contact.getInTouchDescription')}
                lang={language}
                titleId="contact-details-heading"
              />

              <Card
                variant="default"
                padding="md"
                className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
              >
                <dl className="space-y-4 text-sm">
                  <div>
                    <dt
                      className={cn(
                        'text-xs font-semibold text-burgundy',
                        isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                      )}
                    >
                      {t('contact.addressLabel')}
                    </dt>
                    <dd
                      className={cn(
                        'mt-1 text-charcoal/90',
                        address.resolvedLang === 'gu' && 'font-gujarati-body'
                      )}
                      lang={address.resolvedLang}
                    >
                      {address.text}
                    </dd>
                  </div>
                  <div>
                    <dt
                      className={cn(
                        'text-xs font-semibold text-burgundy',
                        isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                      )}
                    >
                      {t('contact.phoneLabel')}
                    </dt>
                    <dd
                      className={cn(
                        'mt-1 text-charcoal/90',
                        phone.resolvedLang === 'gu' && 'font-gujarati-body'
                      )}
                      lang={phone.resolvedLang}
                    >
                      {phone.text}
                    </dd>
                  </div>
                  <div>
                    <dt
                      className={cn(
                        'text-xs font-semibold text-burgundy',
                        isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                      )}
                    >
                      {t('contact.emailLabel')}
                    </dt>
                    <dd
                      className={cn(
                        'mt-1 text-charcoal/90',
                        email.resolvedLang === 'gu' && 'font-gujarati-body'
                      )}
                      lang={email.resolvedLang}
                    >
                      {email.text}
                    </dd>
                  </div>
                  <div>
                    <dt
                      className={cn(
                        'text-xs font-semibold text-burgundy',
                        isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                      )}
                    >
                      {t('contact.timingsLabel')}
                    </dt>
                    <dd
                      className={cn(
                        'mt-1 text-charcoal/90',
                        officeHours.resolvedLang === 'gu' && 'font-gujarati-body'
                      )}
                      lang={officeHours.resolvedLang}
                    >
                      {officeHours.text}
                    </dd>
                  </div>
                </dl>
              </Card>

              <Card
                variant="default"
                padding="md"
                className="space-y-2 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
              >
                <h2
                  className={cn(
                    'font-heading text-lg font-semibold text-burgundy-dark',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('contact.socialLabel')}
                </h2>
                {settings.contact.socialLinks.length > 0 ? (
                  <ul className="flex flex-wrap gap-3 text-sm">
                    {settings.contact.socialLinks.map((social) => (
                      <li key={social.url || social.label}>
                        <a
                          href={social.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-burgundy underline underline-offset-4 hover:text-burgundy-dark"
                        >
                          {social.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={cn('text-sm text-charcoal/75', isGujarati && 'font-gujarati-body')}>
                    {t('common.contentRequired')}
                  </p>
                )}
              </Card>

              <Card
                variant="sandstone"
                padding="md"
                className="space-y-3 rounded-sm border-bronze/30 heritage-card-shadow"
              >
                <h2
                  className={cn(
                    'font-heading text-lg font-semibold text-charcoal',
                    isGujarati && 'font-gujarati-heading'
                  )}
                >
                  {t('contact.mapTitle')}
                </h2>
                {settings.contact.googleMapsUrl ? (
                  <a
                    href={settings.contact.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-sm font-medium text-burgundy underline underline-offset-4 hover:text-burgundy-dark"
                  >
                    {t('contact.mapTitle')} &rarr;
                  </a>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-sm border border-bronze/25 bg-ivory-surface px-4 py-7 text-center">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="mb-2 h-6 w-6 text-burgundy"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <path d="M12 21s-6-5.25-6-10a6 6 0 1 1 12 0c0 4.75-6 10-6 10Z" />
                      <circle cx="12" cy="11" r="2.2" />
                    </svg>
                    <p
                      className={cn(
                        'text-sm text-charcoal/80',
                        isGujarati && 'font-gujarati-body leading-relaxed'
                      )}
                    >
                      {t('contact.mapPending')}
                    </p>
                  </div>
                )}
              </Card>
            </div>

            {/* Enquiry Form Connected to POST /api/enquiries */}
            <div className="lg:col-span-7">
              <div className="rounded-sm border border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface p-6 heritage-card-shadow sm:p-8">
                <SectionHeading
                  title={t('contact.formTitle')}
                  description={t('contact.formDescription')}
                  lang={language}
                  titleId="contact-form-heading"
                />

                <form
                  noValidate
                  onSubmit={handleSubmit}
                  aria-busy={isSubmitting || undefined}
                  className="mt-6 space-y-4"
                >
                  {isSubmitting && (
                    <StatusState
                      variant="loading"
                      title={t('contact.submittingLabel')}
                      lang={language}
                      className="rounded-sm p-4 sm:p-4"
                    />
                  )}

                  {submitState === 'invalid' && (
                    <StatusState
                      variant="error"
                      title={t('contact.errors.formSummary')}
                      lang={language}
                      className="rounded-sm border-burgundy p-4 sm:p-4"
                    />
                  )}

                  {submitState === 'error' && (
                    <StatusState
                      variant="error"
                      title={t('contact.errorTitle')}
                      message={serverFeedback || t('contact.errors.networkFailure')}
                      lang={language}
                      className="rounded-sm border-burgundy p-4 sm:p-4"
                    />
                  )}

                  {submitState === 'success' && (
                    <StatusState
                      variant="info"
                      title={t('contact.successTitle')}
                      message={
                        receiptId
                          ? `${t('contact.successMessage')} (${t('contact.referenceLabel')}: ${receiptId})`
                          : t('contact.successMessage')
                      }
                      lang={language}
                      className="rounded-sm border-burgundy/40 bg-sandstone/40 p-4 sm:p-4"
                    />
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="enquiry-fullName"
                        className={cn(
                          'block text-xs font-semibold text-charcoal',
                          isGujarati && 'font-gujarati-body'
                        )}
                      >
                        {t('contact.fields.fullName')} *
                      </label>
                      <input
                        id="enquiry-fullName"
                        name="fullName"
                        type="text"
                        required
                        disabled={isSubmitting}
                        value={values.fullName}
                        onChange={handleChange}
                        placeholder={t('contact.fields.fullNamePlaceholder')}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'error-fullName' : undefined}
                        className={cn(inputBaseClass, errors.fullName && 'border-burgundy')}
                      />
                      {errors.fullName && (
                        <p id="error-fullName" className="mt-1 text-xs font-medium text-burgundy">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="enquiry-email"
                        className={cn(
                          'block text-xs font-semibold text-charcoal',
                          isGujarati && 'font-gujarati-body'
                        )}
                      >
                        {t('contact.fields.email')} *
                      </label>
                      <input
                        id="enquiry-email"
                        name="email"
                        type="email"
                        required
                        disabled={isSubmitting}
                        value={values.email}
                        onChange={handleChange}
                        placeholder={t('contact.fields.emailPlaceholder')}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'error-email' : undefined}
                        className={cn(inputBaseClass, errors.email && 'border-burgundy')}
                      />
                      {errors.email && (
                        <p id="error-email" className="mt-1 text-xs font-medium text-burgundy">
                          {errors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="enquiry-phone"
                        className={cn(
                          'block text-xs font-semibold text-charcoal',
                          isGujarati && 'font-gujarati-body'
                        )}
                      >
                        {t('contact.fields.phone')}
                      </label>
                      <input
                        id="enquiry-phone"
                        name="phone"
                        type="tel"
                        disabled={isSubmitting}
                        value={values.phone}
                        onChange={handleChange}
                        placeholder={t('contact.fields.phonePlaceholder')}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? 'error-phone' : undefined}
                        className={cn(inputBaseClass, errors.phone && 'border-burgundy')}
                      />
                      {errors.phone && (
                        <p id="error-phone" className="mt-1 text-xs font-medium text-burgundy">
                          {errors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="enquiry-subject"
                        className={cn(
                          'block text-xs font-semibold text-charcoal',
                          isGujarati && 'font-gujarati-body'
                        )}
                      >
                        {t('contact.fields.subject')} *
                      </label>
                      <input
                        id="enquiry-subject"
                        name="subject"
                        type="text"
                        required
                        disabled={isSubmitting}
                        value={values.subject}
                        onChange={handleChange}
                        placeholder={t('contact.fields.subjectPlaceholder')}
                        aria-invalid={Boolean(errors.subject)}
                        aria-describedby={errors.subject ? 'error-subject' : undefined}
                        className={cn(inputBaseClass, errors.subject && 'border-burgundy')}
                      />
                      {errors.subject && (
                        <p id="error-subject" className="mt-1 text-xs font-medium text-burgundy">
                          {errors.subject}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="enquiry-message"
                      className={cn(
                        'block text-xs font-semibold text-charcoal',
                        isGujarati && 'font-gujarati-body'
                      )}
                    >
                      {t('contact.fields.message')} *
                    </label>
                    <textarea
                      id="enquiry-message"
                      name="message"
                      rows={5}
                      required
                      disabled={isSubmitting}
                      value={values.message}
                      onChange={handleChange}
                      placeholder={t('contact.fields.messagePlaceholder')}
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={errors.message ? 'error-message' : undefined}
                      className={cn(inputBaseClass, errors.message && 'border-burgundy')}
                    />
                    {errors.message && (
                      <p id="error-message" className="mt-1 text-xs font-medium text-burgundy">
                        {errors.message}
                      </p>
                    )}
                  </div>

                  <p
                    className={cn(
                      'text-xs text-charcoal/70',
                      isGujarati && 'font-gujarati-body'
                    )}
                  >
                    {t('contact.rateLimitNotice')}
                  </p>

                  <div className="pt-2">
                    <Button
                      type="submit"
                      variant="burgundy"
                      size="md"
                      disabled={isSubmitting}
                      className={cn(
                        'w-full rounded-sm sm:w-auto',
                        isGujarati && 'font-gujarati-body tracking-normal'
                      )}
                    >
                      {isSubmitting ? t('contact.submittingLabel') : t('contact.submitLabel')}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      <CommunityCtaSection
        variant="sandstone"
        bordered
        eyebrow={t('about.journeyEyebrow')}
        title={t('contact.ctaTitle')}
        description={t('contact.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/about'),
          label: t('home.hero.primaryCta'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/events'),
          label: t('home.eventsSection.viewAll'),
        }}
      />
    </>
  );
}
