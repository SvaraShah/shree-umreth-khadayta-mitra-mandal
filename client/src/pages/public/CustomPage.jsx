import { useCallback, useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { isRequestCanceled } from '../../services/dashboardService.js';
import { fetchPublicPageBySlug } from '../../services/pagesService.js';
import { cn } from '../../utils/cn.js';
import { normalizePublicPage } from '../../utils/publicSiteNormalizers.js';

const VALID_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default function CustomPage() {
  const { slug } = useParams();
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings } = usePublicSite();

  const [pageData, setPageData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [retryCounter, setRetryCounter] = useState(0);

  const loadPage = useCallback(
    async (signal) => {
      if (!normalizedSlug || !VALID_SLUG_REGEX.test(normalizedSlug)) {
        setPageData(null);
        setStatus('not_found');
        return;
      }

      setStatus('loading');
      try {
        const res = await fetchPublicPageBySlug(normalizedSlug, { signal });
        if (signal?.aborted) return;
        const rawPage = res?.data?.page || null;
        if (!rawPage) {
          setPageData(null);
          setStatus('not_found');
          return;
        }
        setPageData(normalizePublicPage(rawPage));
        setStatus('success');
      } catch (error) {
        if (isRequestCanceled(error) || signal?.aborted) return;
        setPageData(null);
        if (error?.status === 404 || error?.status === 400) {
          setStatus('not_found');
        } else {
          setStatus('error');
        }
      }
    },
    [normalizedSlug]
  );

  useEffect(() => {
    if (normalizedSlug === 'about') {
      return undefined;
    }

    const controller = new AbortController();
    loadPage(controller.signal);
    return () => controller.abort();
  }, [loadPage, normalizedSlug, retryCounter]);

  if (normalizedSlug === 'about') {
    return <Navigate to={toLocalizedPath('/about')} replace />;
  }

  if (status === 'loading') {
    return (
      <>
        <SeoHead
          title={t('common.loading')}
          ogImageUrl={settings.bannerImages.heritage?.url || undefined}
        />
        <PageBanner
          title={t('pages.sectionEyebrow')}
          backgroundImage={settings.bannerImages.heritage?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow">
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
          </Container>
        </Section>
      </>
    );
  }

  if (status === 'error') {
    return (
      <>
        <SeoHead
          title={t('pages.loadErrorTitle')}
          description={t('pages.loadErrorMessage')}
          ogImageUrl={settings.bannerImages.heritage?.url || undefined}
        />
        <PageBanner
          title={t('pages.loadErrorTitle')}
          backgroundImage={settings.bannerImages.heritage?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('pages.loadErrorTitle') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-6">
            <StatusState
              variant="error"
              title={t('pages.loadErrorTitle')}
              message={t('pages.loadErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={() => setRetryCounter((prev) => prev + 1)}
              lang={language}
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
            <ButtonLink to={toLocalizedPath('')} variant="outline" size="sm">
              &larr; {t('pages.backHome')}
            </ButtonLink>
          </Container>
        </Section>
      </>
    );
  }

  if (status === 'not_found' || !pageData) {
    return (
      <>
        <SeoHead
          title={t('pages.notFoundTitle')}
          description={t('pages.notFoundMessage')}
          ogImageUrl={settings.bannerImages.heritage?.url || undefined}
        />
        <PageBanner
          title={t('pages.notFoundTitle')}
          backgroundImage={settings.bannerImages.heritage?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('pages.notFoundTitle') },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-6">
            <StatusState
              variant="empty"
              title={t('pages.notFoundTitle')}
              message={t('pages.notFoundMessage')}
              lang={language}
              className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
            <ButtonLink to={toLocalizedPath('')} variant="burgundy" size="sm">
              {t('pages.backHome')}
            </ButtonLink>
          </Container>
        </Section>
      </>
    );
  }

  const pageTitle = resolveField(pageData.title, '').text || t('pages.sectionEyebrow');
  const pageSubtitle = resolveField(pageData.subtitle, '').text;
  const introduction = resolveField(pageData.introduction, '');
  const history = resolveField(pageData.history, '');
  const vision = resolveField(pageData.vision, '');
  const mission = resolveField(pageData.mission, '');
  const values = resolveField(pageData.values, '');
  const establishmentYear = resolveField(pageData.establishmentYear, '');

  const seoTitle = resolveField(pageData.seo?.metaTitle, '').text || pageTitle;
  const seoDesc =
    resolveField(pageData.seo?.metaDescription, '').text ||
    pageSubtitle ||
    introduction.text;
  const seoImageUrl =
    pageData.seo?.ogImage?.url || settings.bannerImages.heritage?.url || undefined;

  const principleCards = [
    { key: 'vision', title: t('about.visionTitle'), field: vision },
    { key: 'mission', title: t('about.missionTitle'), field: mission },
    { key: 'values', title: t('about.valuesTitle'), field: values },
  ].filter((item) => Boolean(item.field.text));

  return (
    <>
      <SeoHead
        title={seoTitle}
        description={seoDesc}
        ogImageUrl={seoImageUrl}
      />

      <PageBanner
        title={pageTitle}
        subtitle={pageSubtitle}
        backgroundImage={settings.bannerImages.heritage?.url}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: pageTitle },
        ]}
      />

      {introduction.text && (
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-4">
            <SectionHeading
              eyebrow={t('pages.sectionEyebrow')}
              title={pageTitle}
              lang={language}
              titleId="custom-page-intro-heading"
            />
            <p
              lang={introduction.resolvedLang}
              className={cn(
                'whitespace-pre-line text-base leading-relaxed text-charcoal/90 sm:text-lg',
                introduction.resolvedLang === 'gu' &&
                  'font-gujarati-body leading-loose'
              )}
            >
              {introduction.text}
            </p>
          </Container>
        </Section>
      )}

      {(history.text || pageData.hasVerifiedEstablishmentYear) && (
        <Section variant="sandstone" spacing="lg" bordered>
          <Container>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              {pageData.hasVerifiedEstablishmentYear && (
                <Card
                  variant="default"
                  padding="lg"
                  className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow md:col-span-5"
                >
                  <p
                    className={cn(
                      'text-xs font-semibold text-burgundy',
                      isGujarati
                        ? 'font-gujarati-body text-sm'
                        : 'uppercase tracking-wider'
                    )}
                  >
                    {t('about.establishmentYearLabel')}
                  </p>
                  <p
                    lang={establishmentYear.resolvedLang}
                    className={cn(
                      'mt-2 text-base font-medium text-charcoal',
                      establishmentYear.resolvedLang === 'gu' &&
                        'font-gujarati-body'
                    )}
                  >
                    {establishmentYear.text}
                  </p>
                </Card>
              )}

              {history.text && (
                <Card
                  variant="default"
                  padding="lg"
                  className={cn(
                    'rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow',
                    pageData.hasVerifiedEstablishmentYear
                      ? 'md:col-span-7'
                      : 'md:col-span-12'
                  )}
                >
                  <p
                    lang={history.resolvedLang}
                    className={cn(
                      'whitespace-pre-line text-sm leading-relaxed text-charcoal/85 sm:text-base',
                      history.resolvedLang === 'gu' &&
                        'font-gujarati-body leading-loose'
                    )}
                  >
                    {history.text}
                  </p>
                </Card>
              )}
            </div>
          </Container>
        </Section>
      )}

      {principleCards.length > 0 && (
        <Section variant="ivory" spacing="lg">
          <Container>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {principleCards.map((item) => (
                <Card
                  key={item.key}
                  variant="default"
                  padding="lg"
                  className="rounded-sm border-bronze/30 border-t-2 border-t-burgundy bg-ivory-surface heritage-card-shadow"
                >
                  <h2
                    className={cn(
                      'font-heading text-xl font-semibold text-charcoal',
                      isGujarati && 'font-gujarati-heading'
                    )}
                  >
                    {item.title}
                  </h2>
                  <p
                    lang={item.field.resolvedLang}
                    className={cn(
                      'mt-2.5 text-sm leading-relaxed text-charcoal/85',
                      item.field.resolvedLang === 'gu' &&
                        'font-gujarati-body leading-loose'
                    )}
                  >
                    {item.field.text}
                  </p>
                </Card>
              ))}
            </div>
          </Container>
        </Section>
      )}

      {Array.isArray(pageData.initiatives) && pageData.initiatives.length > 0 && (
        <Section variant="sandstone" spacing="lg" bordered>
          <Container>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {pageData.initiatives.map((item) => {
                const title = resolveField(item.title);
                const description = resolveField(item.description);
                return (
                  <Card
                    key={item.id}
                    variant="default"
                    padding="md"
                    className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
                  >
                    <h2
                      lang={title.resolvedLang}
                      className={cn(
                        'font-heading text-xl font-semibold text-burgundy-dark',
                        title.resolvedLang === 'gu' && 'font-gujarati-heading'
                      )}
                    >
                      {title.text}
                    </h2>
                    <p
                      lang={description.resolvedLang}
                      className={cn(
                        'mt-2.5 text-sm leading-relaxed text-charcoal/80',
                        description.resolvedLang === 'gu' &&
                          'font-gujarati-body leading-loose'
                      )}
                    >
                      {description.text}
                    </p>
                  </Card>
                );
              })}
            </div>
          </Container>
        </Section>
      )}

      <CommunityCtaSection
        variant="ivory"
        eyebrow={t('about.ctaEyebrow')}
        title={t('about.ctaTitle')}
        description={t('about.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/about'),
          label: t('nav.about'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('about.ctaContact'),
        }}
      />
    </>
  );
}
