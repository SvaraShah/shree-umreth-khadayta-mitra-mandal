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
import { cn } from '../../utils/cn.js';
import { formatDisplayDate } from '../../utils/eventsAdapter.js';

export default function AnnouncementsPage({ announcements: announcementsProp }) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const {
    settings,
    announcements: publicAnnouncements,
    moduleStates,
    allowDemoFallback,
    reloadPublicSite,
  } = usePublicSite();
  const isManagedByContext = announcementsProp === undefined;
  const showLoading =
    isManagedByContext && moduleStates.announcements === 'loading';
  const showError = isManagedByContext && moduleStates.announcements === 'error';

  const announcements =
    announcementsProp !== undefined
      ? announcementsProp
      : publicAnnouncements.length > 0
        ? publicAnnouncements
        : defaultAnnouncements;

  const publishedAnnouncements = announcements
    .filter((item) => item && item.status === 'published')
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));

  const usingDemoFallback =
    !showLoading &&
    !showError &&
    publishedAnnouncements.length === 0 &&
    allowDemoFallback &&
    announcementsProp === undefined &&
    demoAnnouncements.length > 0;
  const displayItems = usingDemoFallback
    ? demoAnnouncements
    : publishedAnnouncements;
  const [featuredItem, ...otherItems] = displayItems;

  return (
    <>
      <SeoHead
        title={t('announcements.title')}
        description={t('announcements.subtitle')}
        ogImageUrl={settings.bannerImages.diyas?.url || undefined}
      />
      <PageBanner
        title={t('announcements.title')}
        subtitle={t('announcements.subtitle')}
        backgroundImage={settings.bannerImages.diyas?.url}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('announcements.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container className="space-y-8">
          {showLoading ? (
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
            />
          ) : showError ? (
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={reloadPublicSite}
              lang={language}
              className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
            />
          ) : (
            <>
              {usingDemoFallback && (
                <StatusState
                  variant="info"
                  title={t('announcements.demoNoticeTitle')}
                  message={t('announcements.demoNoticeBody')}
                  lang={language}
                  className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
                />
              )}

              {displayItems.length === 0 ? (
            <StatusState
              variant="empty"
              title={t('announcements.emptyTitle')}
              message={t('announcements.emptyMessage')}
              lang={language}
              className="rounded-sm bg-ivory-surface border-bronze/30 heritage-card-shadow"
            />
          ) : (
            <div className="space-y-8">
              {featuredItem && (() => {
                const title = resolveField(featuredItem.title);
                const summary = resolveField(featuredItem.summary || featuredItem.description);
                const altText = featuredItem.featuredImage?.alt
                  ? resolveField(featuredItem.featuredImage.alt).text
                  : title.text;
                const dateDisplay = featuredItem.isDemo
                  ? resolveField(featuredItem.displayDateLabel).text
                  : `${t('announcements.publishedOn')}: ${formatDisplayDate(
                      featuredItem.publishedAt,
                      language
                    )}`;

                return (
                  <Card
                    as="article"
                    variant="default"
                    padding="lg"
                    className="grid grid-cols-1 gap-6 rounded-sm border-bronze/30 border-t-4 border-t-burgundy bg-ivory-surface heritage-card-shadow lg:grid-cols-12 lg:items-center"
                  >
                    {featuredItem.featuredImage?.url && (
                      <div className="lg:col-span-5">
                        <ResponsiveImage
                          src={featuredItem.featuredImage.url}
                          alt={altText}
                          aspect="landscape"
                          priority
                          lang={language}
                          className="rounded-sm"
                        />
                      </div>
                    )}

                    <div
                      className={cn(
                        'space-y-3.5',
                        featuredItem.featuredImage?.url ? 'lg:col-span-7' : 'lg:col-span-12'
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={featuredItem.isDemo ? 'outline' : 'burgundy'}
                          lang={language}
                        >
                          {featuredItem.isDemo
                            ? t('common.demoBadge')
                            : t('announcements.featuredBadge')}
                        </Badge>
                        <Badge variant="accent" lang={language}>
                          {dateDisplay}
                        </Badge>
                      </div>

                      <h2
                        lang={title.resolvedLang}
                        className={cn(
                          'font-heading text-2xl font-semibold text-burgundy-dark sm:text-3xl',
                          title.resolvedLang === 'gu' && 'font-gujarati-heading leading-snug'
                        )}
                      >
                        {title.text}
                      </h2>

                      <p
                        lang={summary.resolvedLang}
                        className={cn(
                          'text-sm leading-relaxed text-charcoal/85 sm:text-base',
                          summary.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                        )}
                      >
                        {summary.text}
                      </p>

                      <div className="pt-1">
                        <ButtonLink
                          to={toLocalizedPath(`/announcements/${featuredItem.slug}`)}
                          variant="burgundy"
                          size="sm"
                          className={cn(
                            'rounded-sm',
                            isGujarati && 'font-gujarati-body tracking-normal'
                          )}
                        >
                          {t('common.readMore')} &rarr;
                        </ButtonLink>
                      </div>
                    </div>
                  </Card>
                );
              })()}

              {otherItems.length > 0 && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {otherItems.map((item) => {
                    const title = resolveField(item.title);
                    const summary = resolveField(item.summary || item.description);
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
                      <Card
                        key={item._id || item.slug}
                        as="article"
                        variant="default"
                        padding="md"
                        interactive
                        className="flex flex-col justify-between gap-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow hover:border-burgundy/45"
                      >
                        <div className="space-y-3.5">
                          {item.featuredImage?.url && (
                            <ResponsiveImage
                              src={item.featuredImage.url}
                              alt={altText}
                              aspect="landscape"
                              lang={language}
                              className="rounded-sm"
                            />
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {item.isDemo ? (
                              <Badge variant="outline" lang={language}>
                                {t('common.demoBadge')}
                              </Badge>
                            ) : (
                              <Badge variant="burgundy" lang={language}>
                                {t('nav.announcements')}
                              </Badge>
                            )}
                            <Badge variant="accent" lang={language}>
                              {dateDisplay}
                            </Badge>
                          </div>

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
                            lang={summary.resolvedLang}
                            className={cn(
                              'text-sm leading-relaxed text-charcoal/80',
                              summary.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                            )}
                          >
                            {summary.text}
                          </p>
                        </div>

                        <ButtonLink
                          to={toLocalizedPath(`/announcements/${item.slug}`)}
                          variant="outline"
                          size="sm"
                          className={cn(
                            'self-start rounded-sm hover:border-burgundy hover:text-burgundy focus-visible:outline-burgundy',
                            isGujarati && 'font-gujarati-body tracking-normal'
                          )}
                        >
                          {t('common.readMore')} &rarr;
                        </ButtonLink>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}
            </>
          )}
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
