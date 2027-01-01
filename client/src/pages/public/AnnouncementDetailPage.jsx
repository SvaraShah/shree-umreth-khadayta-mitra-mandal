import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import { demoAnnouncements } from '../../data/content/demoShowcaseContent.js';
import { announcements as defaultAnnouncements } from '../../data/content/mandalContent.js';
import { fetchPublicAnnouncementBySlug } from '../../services/communityContentService.js';
import { isRequestCanceled } from '../../services/dashboardService.js';
import { cn } from '../../utils/cn.js';
import { formatDisplayDate } from '../../utils/eventsAdapter.js';

export default function AnnouncementDetailPage({
  announcements: announcementsProp,
}) {
  const { slug } = useParams();
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const {
    settings,
    announcements: publicAnnouncements,
    moduleStates,
    allowDemoFallback,
    reloadPublicSite,
  } = usePublicSite();

  const isManagedByContext = announcementsProp === undefined;
  const announcements =
    announcementsProp !== undefined
      ? announcementsProp
      : publicAnnouncements.length > 0
        ? publicAnnouncements
        : defaultAnnouncements;

  const contextItem =
    announcements.find(
      (entry) =>
        entry && entry.status === 'published' && entry.slug === normalizedSlug
    ) || null;

  const [fetchedItem, setFetchedItem] = useState(null);
  const [detailState, setDetailState] = useState('idle');
  const [retryCounter, setRetryCounter] = useState(0);

  const loadSlugDetail = useCallback(
    async (signal) => {
      if (!normalizedSlug) {
        setFetchedItem(null);
        setDetailState('not_found');
        return;
      }

      setDetailState('loading');
      try {
        const res = await fetchPublicAnnouncementBySlug(normalizedSlug, {
          signal,
        });
        if (signal?.aborted) return;
        const found = res?.data?.announcement || null;
        if (found && found.status === 'published') {
          setFetchedItem(found);
          setDetailState('success');
        } else {
          setFetchedItem(null);
          setDetailState('not_found');
        }
      } catch (error) {
        if (isRequestCanceled(error) || signal?.aborted) return;
        setFetchedItem(null);
        if (error?.status === 404 || error?.status === 400) {
          setDetailState('not_found');
        } else {
          setDetailState('error');
        }
      }
    },
    [normalizedSlug]
  );

  useEffect(() => {
    if (!isManagedByContext || contextItem) {
      setFetchedItem(null);
      setDetailState('idle');
      return undefined;
    }

    if (moduleStates.announcements === 'loading') {
      return undefined;
    }

    const controller = new AbortController();
    loadSlugDetail(controller.signal);
    return () => controller.abort();
  }, [
    contextItem,
    isManagedByContext,
    loadSlugDetail,
    moduleStates.announcements,
    retryCounter,
  ]);

  const isWaitingForContext =
    isManagedByContext &&
    !contextItem &&
    moduleStates.announcements === 'loading';
  const showLoading = isWaitingForContext || detailState === 'loading';
  const publishedCount = announcements.filter(
    (entry) => entry && entry.status === 'published'
  ).length;
  const demoItem =
    !showLoading &&
    allowDemoFallback &&
    publishedCount === 0 &&
    !contextItem &&
    !fetchedItem &&
    detailState !== 'error'
      ? demoAnnouncements.find((entry) => entry.slug === normalizedSlug) || null
      : null;

  const item = contextItem || fetchedItem || demoItem || null;
  const showError = !item && !showLoading && detailState === 'error';

  const handleRetry = () => {
    reloadPublicSite();
    setRetryCounter((prev) => prev + 1);
  };

  if (showLoading) {
    return (
      <>
        <SeoHead
          title={t('announcements.title')}
          description={t('announcements.subtitle')}
          ogImageUrl={settings.bannerImages.diyas?.url || undefined}
        />
        <PageBanner
          title={t('announcements.title')}
          backgroundImage={settings.bannerImages.diyas?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            {
              label: t('announcements.title'),
              to: toLocalizedPath('/announcements'),
            },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow">
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm bg-ivory-surface heritage-card-shadow"
            />
          </Container>
        </Section>
      </>
    );
  }

  if (showError) {
    return (
      <>
        <SeoHead
          title={t('announcements.title')}
          description={t('announcements.subtitle')}
          ogImageUrl={settings.bannerImages.diyas?.url || undefined}
        />
        <PageBanner
          title={t('announcements.title')}
          backgroundImage={settings.bannerImages.diyas?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            {
              label: t('announcements.title'),
              to: toLocalizedPath('/announcements'),
            },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-6">
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={handleRetry}
              lang={language}
              className="rounded-sm bg-ivory-surface heritage-card-shadow"
            />
            <ButtonLink
              to={toLocalizedPath('/announcements')}
              variant="outline"
              size="sm"
              className="rounded-sm hover:border-burgundy hover:text-burgundy"
            >
              &larr; {t('announcements.backToAnnouncements')}
            </ButtonLink>
          </Container>
        </Section>
      </>
    );
  }

  if (!item) {
    return (
      <>
        <SeoHead
          title={t('announcements.detailNotFoundTitle')}
          description={t('announcements.detailNotFoundMessage')}
          ogImageUrl={settings.bannerImages.diyas?.url || undefined}
        />
        <PageBanner
          title={t('announcements.title')}
          backgroundImage={settings.bannerImages.diyas?.url}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            {
              label: t('announcements.title'),
              to: toLocalizedPath('/announcements'),
            },
          ]}
        />
        <Section variant="ivory" spacing="lg">
          <Container size="narrow" className="space-y-6">
            <StatusState
              variant="empty"
              title={t('announcements.detailNotFoundTitle')}
              message={t('announcements.detailNotFoundMessage')}
              lang={language}
              className="rounded-sm bg-ivory-surface heritage-card-shadow"
            />
            <ButtonLink
              to={toLocalizedPath('/announcements')}
              variant="outline"
              size="sm"
              className="rounded-sm hover:border-burgundy hover:text-burgundy"
            >
              &larr; {t('announcements.backToAnnouncements')}
            </ButtonLink>
          </Container>
        </Section>
      </>
    );
  }

  const title = resolveField(item.title);
  const summary = resolveField(item.summary || item.description, '');
  const body = resolveField(item.description || item.summary);
  const altText = item.featuredImage?.alt
    ? resolveField(item.featuredImage.alt).text
    : title.text;
  const dateDisplay = item.isDemo
    ? resolveField(item.displayDateLabel).text
    : `${t('announcements.publishedOn')}: ${formatDisplayDate(
        item.publishedAt,
        language
      )}`;

  return (
    <>
      <SeoHead
        title={title.text}
        description={summary.text || t('announcements.subtitle')}
        ogImageUrl={
          item.featuredImage?.url ||
          settings.bannerImages.diyas?.url ||
          undefined
        }
      />
      <PageBanner
        title={title.text}
        backgroundImage={settings.bannerImages.diyas?.url}
        lang={title.resolvedLang}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          {
            label: t('announcements.title'),
            to: toLocalizedPath('/announcements'),
          },
          { label: title.text },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container size="narrow" className="space-y-6">
          {item.isDemo && (
            <StatusState
              variant="info"
              title={t('common.demoBadge')}
              message={t('announcements.demoBannerNotice')}
              lang={language}
              className="rounded-sm bg-ivory-surface heritage-card-shadow"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {item.isDemo && (
                <Badge variant="outline" lang={language}>
                  {t('common.demoBadge')}
                </Badge>
              )}
              <Badge variant="burgundy" lang={language}>
                {dateDisplay}
              </Badge>
            </div>
            <ButtonLink
              to={toLocalizedPath('/announcements')}
              variant="outline"
              size="sm"
              className={cn(
                'rounded-sm hover:border-burgundy hover:text-burgundy focus-visible:outline-burgundy',
                isGujarati && 'font-gujarati-body tracking-normal'
              )}
            >
              &larr; {t('announcements.backToAnnouncements')}
            </ButtonLink>
          </div>

          {item.featuredImage?.url && (
            <ResponsiveImage
              src={item.featuredImage.url}
              alt={altText}
              aspect="landscape"
              priority
              lang={language}
              className="rounded-sm"
            />
          )}

          <Card
            variant="default"
            padding="lg"
            className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
          >
            <p
              lang={body.resolvedLang}
              className={cn(
                'whitespace-pre-line text-base leading-relaxed text-charcoal/85',
                body.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
              )}
            >
              {body.text}
            </p>
          </Card>
        </Container>
      </Section>

      <CommunityCtaSection
        variant="sandstone"
        bordered
        eyebrow={t('home.announcementsSection.eyebrow')}
        title={t('announcements.ctaTitle')}
        description={t('announcements.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/events'),
          label: t('home.eventsSection.viewAll'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('about.ctaContact'),
        }}
      />
    </>
  );
}
