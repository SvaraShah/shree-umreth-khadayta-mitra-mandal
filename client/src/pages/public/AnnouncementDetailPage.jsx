import { useParams } from 'react-router-dom';
import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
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

export default function AnnouncementDetailPage({ announcements = defaultAnnouncements }) {
  const { slug } = useParams();
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();

  const realItem = announcements.find(
    (entry) => entry && entry.status === 'published' && entry.slug === slug
  );
  const demoItem =
    announcements.filter((entry) => entry && entry.status === 'published').length === 0
      ? demoAnnouncements.find((entry) => entry.slug === slug)
      : null;
  const item = realItem || demoItem || null;

  if (!item) {
    return (
      <>
        <PageBanner
          title={t('announcements.title')}
          backgroundImage={siteSettings.bannerImages.diyas}
          lang={language}
          breadcrumbs={[
            { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
            { label: t('announcements.title'), to: toLocalizedPath('/announcements') },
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
  const body = resolveField(item.description || item.summary);
  const altText = item.featuredImage?.alt
    ? resolveField(item.featuredImage.alt).text
    : title.text;
  const dateDisplay = item.isDemo
    ? resolveField(item.displayDateLabel).text
    : `${t('announcements.publishedOn')}: ${formatDisplayDate(item.publishedAt, language)}`;

  return (
    <>
      <PageBanner
        title={title.text}
        backgroundImage={siteSettings.bannerImages.diyas}
        lang={title.resolvedLang}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('announcements.title'), to: toLocalizedPath('/announcements') },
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
