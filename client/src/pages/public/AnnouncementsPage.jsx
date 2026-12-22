import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { ButtonLink } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { demoAnnouncements } from '../../data/content/demoShowcaseContent.js';
import {
  announcements as defaultAnnouncements,
  siteSettings,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';
import { formatDisplayDate } from '../../utils/eventsAdapter.js';

export default function AnnouncementsPage({ announcements = defaultAnnouncements }) {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();

  const publishedAnnouncements = announcements
    .filter((item) => item && item.status === 'published')
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

  const usingDemoFallback =
    announcements.length === 0 && demoAnnouncements.length > 0;
  const displayItems = usingDemoFallback ? demoAnnouncements : publishedAnnouncements;

  return (
    <>
      <PageBanner
        title={t('announcements.title')}
        subtitle={t('announcements.subtitle')}
        backgroundImage={siteSettings.bannerImages.diyas}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('announcements.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container size="narrow" className="space-y-6">
          {usingDemoFallback && (
            <StatusState
              variant="info"
              title={t('announcements.demoNoticeTitle')}
              message={t('announcements.demoNoticeBody')}
              lang={language}
            />
          )}

          {displayItems.length === 0 ? (
            <StatusState
              variant="empty"
              title={t('announcements.emptyTitle')}
              message={t('announcements.emptyMessage')}
              lang={language}
            />
          ) : (
            <div className="space-y-6">
              {displayItems.map((item) => {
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
                    className="grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-center"
                  >
                    {item.featuredImage?.url && (
                      <div className="sm:col-span-4">
                        <ResponsiveImage
                          src={item.featuredImage.url}
                          alt={altText}
                          aspect="landscape"
                          lang={language}
                        />
                      </div>
                    )}

                    <div
                      className={cn(
                        'space-y-3',
                        item.featuredImage?.url ? 'sm:col-span-8' : 'sm:col-span-12'
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {item.isDemo && (
                          <Badge variant="outline">{t('common.demoBadge')}</Badge>
                        )}
                        <Badge variant="accent">{dateDisplay}</Badge>
                      </div>

                      <h2
                        lang={title.resolvedLang}
                        className={cn(
                          'text-2xl font-semibold text-charcoal',
                          title.resolvedLang === 'gu' && 'font-gujarati-heading'
                        )}
                      >
                        {title.text}
                      </h2>

                      <p
                        lang={summary.resolvedLang}
                        className="text-sm leading-relaxed text-charcoal/80"
                      >
                        {summary.text}
                      </p>

                      <ButtonLink
                        to={toLocalizedPath(`/announcements/${item.slug}`)}
                        variant="outline"
                        size="sm"
                      >
                        {t('common.readMore')} &rarr;
                      </ButtonLink>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
