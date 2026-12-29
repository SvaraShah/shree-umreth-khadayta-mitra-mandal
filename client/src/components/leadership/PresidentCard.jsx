import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';
import { ResponsiveImage } from '../common/ResponsiveImage.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

/**
 * Editorial president profile card displaying official portrait slot, bilingual names,
 * designation, verified tenure years, multi-tenure counts, and expandable biography/achievements.
 */
export function PresidentCard({ tenure, highlighted = false }) {
  const { language, isGujarati, t, resolveField } = useLanguage();
  const [expanded, setExpanded] = useState(highlighted);

  const person = tenure.person || {};
  const primaryName = resolveField(person.name);
  const secondaryLang = language === 'gu' ? 'en' : 'gu';
  const secondaryName =
    person.name && typeof person.name[secondaryLang] === 'string'
      ? person.name[secondaryLang].trim()
      : '';

  const designation = tenure.designation
    ? resolveField(tenure.designation, t('presidents.designationDefault'))
    : { text: t('presidents.designationDefault'), resolvedLang: language };
  const biography = resolveField(person.biography, '');
  const achievements = resolveField(tenure.achievements, '');
  const hasDetails = Boolean(biography.text || achievements.text);
  const detailsId = `president-details-${tenure._id}`;
  const tenureText = `${tenure.fromYear} – ${
    tenure.isCurrent ? t('presidents.presentLabel') : tenure.toYear
  }`;

  const multipleTenures =
    Array.isArray(tenure.allPersonTenures) && tenure.allPersonTenures.length > 1
      ? tenure.allPersonTenures
      : null;

  return (
    <Card
      as="article"
      variant={highlighted ? 'sandstone' : 'default'}
      padding="md"
      interactive={!highlighted}
      className={cn(
        'rounded-sm bg-ivory-surface heritage-card-shadow',
        highlighted
          ? 'border-burgundy/40 border-t-4 border-t-burgundy bg-sandstone/30'
          : 'border-bronze/30 hover:border-burgundy/45'
      )}
    >
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-start">
        <div className="sm:col-span-4 lg:col-span-3">
          <ResponsiveImage
            src={person.photo?.url}
            alt={primaryName.text}
            aspect="portrait"
            placeholderLabel={t('common.photoRequired')}
            lang={language}
            className="rounded-sm"
          />
        </div>

        <div className="space-y-3.5 sm:col-span-8 lg:col-span-9">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={highlighted ? 'burgundy' : 'accent'} lang={language}>
              {highlighted ? t('presidents.currentHighlightTitle') : tenureText}
            </Badge>
            {highlighted && (
              <Badge variant="outline" lang={language}>
                {tenureText}
              </Badge>
            )}
            <Badge variant="default" lang={designation.resolvedLang}>
              {designation.text}
            </Badge>
            {multipleTenures && (
              <Badge variant="outline" lang={language}>
                {t('presidents.multipleTenuresLabel')}: {multipleTenures.length}
              </Badge>
            )}
          </div>

          <div>
            <h3
              lang={primaryName.resolvedLang}
              className={cn(
                'font-heading text-2xl font-semibold text-burgundy-dark',
                primaryName.resolvedLang === 'gu' && 'font-gujarati-heading'
              )}
            >
              {primaryName.text}
            </h3>
            {secondaryName && secondaryName !== primaryName.text && (
              <p
                lang={secondaryLang}
                className={cn(
                  'mt-0.5 text-sm text-bronze',
                  secondaryLang === 'gu' && 'font-gujarati-body'
                )}
              >
                {secondaryName}
              </p>
            )}
          </div>

          {multipleTenures && (
            <p className={cn('text-xs text-charcoal/75', isGujarati && 'font-gujarati-body')}>
              {t('presidents.tenureLabel')}:{' '}
              {multipleTenures
                .map(
                  (item) =>
                    `${item.fromYear}–${
                      item.isCurrent ? t('presidents.presentLabel') : item.toYear
                    }`
                )
                .join(' · ')}
            </p>
          )}

          {hasDetails && (
            <div>
              <Button
                variant="outline"
                size="sm"
                aria-expanded={expanded}
                aria-controls={detailsId}
                onClick={() => setExpanded((prev) => !prev)}
                className={cn(
                  'rounded-sm hover:border-burgundy hover:text-burgundy focus-visible:outline-burgundy',
                  isGujarati && 'font-gujarati-body tracking-normal'
                )}
              >
                {expanded ? t('presidents.hideDetails') : t('presidents.showDetails')}
              </Button>

              {expanded && (
                <div
                  id={detailsId}
                  className="mt-4 space-y-3 border-t border-bronze/20 pt-4 text-sm leading-relaxed text-charcoal/85"
                >
                  {biography.text && (
                    <div>
                      <p
                        className={cn(
                          'text-xs font-semibold text-burgundy',
                          isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                        )}
                      >
                        {t('presidents.biographyLabel')}
                      </p>
                      <p
                        className={cn(
                          'mt-1',
                          biography.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                        )}
                        lang={biography.resolvedLang}
                      >
                        {biography.text}
                      </p>
                    </div>
                  )}
                  {achievements.text && (
                    <div>
                      <p
                        className={cn(
                          'text-xs font-semibold text-burgundy',
                          isGujarati ? 'font-gujarati-body' : 'uppercase tracking-wider'
                        )}
                      >
                        {t('presidents.achievementsLabel')}
                      </p>
                      <p
                        className={cn(
                          'mt-1',
                          achievements.resolvedLang === 'gu' && 'font-gujarati-body leading-loose'
                        )}
                        lang={achievements.resolvedLang}
                      >
                        {achievements.text}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
