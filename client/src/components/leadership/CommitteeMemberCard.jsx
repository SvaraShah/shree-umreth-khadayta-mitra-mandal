import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';
import { ResponsiveImage } from '../common/ResponsiveImage.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';

/**
 * Committee member profile card with consistent portrait frame, designation badge,
 * bilingual name hierarchy, and optional short biography.
 */
export function CommitteeMemberCard({ membership }) {
  const { language, t, resolveField } = useLanguage();
  const person = membership.person || {};

  const primaryName = resolveField(person.name);
  const secondaryLang = language === 'gu' ? 'en' : 'gu';
  const secondaryName =
    person.name && typeof person.name[secondaryLang] === 'string'
      ? person.name[secondaryLang].trim()
      : '';

  const designation = resolveField(membership.designation);
  const bio = resolveField(person.biography, '');

  return (
    <Card
      as="article"
      variant="default"
      padding="md"
      interactive
      className="flex h-full flex-col justify-between gap-4 rounded-sm border-bronze/30 border-t-2 border-t-burgundy bg-ivory-surface heritage-card-shadow hover:border-burgundy/45"
    >
      <div className="space-y-4">
        <ResponsiveImage
          src={person.photo?.url}
          alt={primaryName.text}
          aspect="portrait"
          placeholderLabel={t('common.photoRequired')}
          lang={language}
          className="rounded-sm"
        />

        <div className="space-y-1.5 text-center">
          <Badge variant="burgundy" lang={designation.resolvedLang}>
            {designation.text}
          </Badge>

          <h3
            lang={primaryName.resolvedLang}
            className={cn(
              'pt-1 font-heading text-xl font-semibold text-burgundy-dark',
              primaryName.resolvedLang === 'gu' && 'font-gujarati-heading'
            )}
          >
            {primaryName.text}
          </h3>

          {secondaryName && secondaryName !== primaryName.text && (
            <p
              lang={secondaryLang}
              className={cn(
                'text-xs text-bronze',
                secondaryLang === 'gu' && 'font-gujarati-body'
              )}
            >
              {secondaryName}
            </p>
          )}
        </div>
      </div>

      {bio.text && (
        <p
          lang={bio.resolvedLang}
          className={cn(
            'border-t border-bronze/20 pt-3 text-center text-sm leading-relaxed text-charcoal/80',
            bio.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
          )}
        >
          {bio.text}
        </p>
      )}
    </Card>
  );
}
