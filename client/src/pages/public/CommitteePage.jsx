import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { CommitteeMemberCard } from '../../components/leadership/CommitteeMemberCard.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  committeeMemberships as defaultMemberships,
  currentCommitteeTerm as defaultTerm,
  getPublishedCommitteeData,
  persons as defaultPersons,
  siteSettings,
} from '../../data/content/mandalContent.js';

export default function CommitteePage({
  persons = defaultPersons,
  memberships = defaultMemberships,
  term = defaultTerm,
}) {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();
  const { term: activeTerm, members } = getPublishedCommitteeData(
    persons,
    memberships,
    term
  );

  const termLabel = activeTerm ? resolveField(activeTerm.title) : null;

  return (
    <>
      <PageBanner
        title={t('committee.title')}
        subtitle={t('committee.subtitle')}
        backgroundImage={siteSettings.bannerImages.heritage}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('committee.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          <div className="flex flex-col items-center gap-4 text-center">
            <SectionHeading
              eyebrow={t('committee.introEyebrow')}
              title={t('committee.introTitle')}
              description={t('committee.introDescription')}
              align="center"
              lang={language}
              titleId="committee-intro-heading"
            />
            {termLabel && (
              <Badge variant="burgundy" lang={termLabel.resolvedLang}>
                {t('committee.tenureLabel')}: {termLabel.text}
              </Badge>
            )}
          </div>

          {activeTerm?.groupPhoto?.url && (
            <div className="mx-auto mt-8 max-w-4xl rounded-sm border border-bronze/25 bg-ivory-surface p-2 heritage-card-shadow">
              <ResponsiveImage
                src={activeTerm.groupPhoto.url}
                alt={t('committee.groupPhotoLabel')}
                aspect="landscape"
                placeholderLabel={t('common.photoRequired')}
                lang={language}
                className="border-0"
              />
            </div>
          )}

          {members.length === 0 ? (
            <div className="mx-auto mt-10 max-w-3xl">
              <StatusState
                variant="empty"
                title={t('committee.emptyTitle')}
                message={t('committee.emptyMessage')}
                lang={language}
                className="rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
              />
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {members.map((membership) => (
                <CommitteeMemberCard key={membership._id} membership={membership} />
              ))}
            </div>
          )}
        </Container>
      </Section>

      <CommunityCtaSection
        variant="sandstone"
        bordered
        eyebrow={t('home.leadership.eyebrow')}
        title={t('committee.ctaTitle')}
        description={t('committee.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/presidents'),
          label: t('about.ctaPresidents'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('about.ctaContact'),
        }}
      />
    </>
  );
}
