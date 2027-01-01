import { useState } from 'react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { StatusState } from '../ui/StatusState.jsx';
import { cn } from '../../utils/cn.js';

function resolvePreviewText(bilingualObj, previewLang) {
  const raw =
    bilingualObj && typeof bilingualObj === 'object'
      ? bilingualObj[previewLang]
      : '';
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return {
    hasValue: trimmed.length > 0,
    text: trimmed,
  };
}

/**
 * Private, XSS-safe preview of current unsaved/draft CMS page state in English or Gujarati.
 * Uses pure JSX text rendering only (never dangerouslySetInnerHTML).
 */
export function PagePreviewPanel({
  values,
  status = 'draft',
  language = 'en',
  isGujarati,
  t,
}) {
  const [previewLang, setPreviewLang] = useState(
    language === 'gu' ? 'gu' : 'en'
  );
  const isPreviewGu = previewLang === 'gu';

  const titleState = resolvePreviewText(values?.title, previewLang);
  const subtitleState = resolvePreviewText(values?.subtitle, previewLang);
  const estYearState = resolvePreviewText(
    values?.establishmentYear,
    previewLang
  );
  const introState = resolvePreviewText(values?.introduction, previewLang);
  const historyState = resolvePreviewText(values?.history, previewLang);
  const visionState = resolvePreviewText(values?.vision, previewLang);
  const missionState = resolvePreviewText(values?.mission, previewLang);
  const valuesState = resolvePreviewText(values?.values, previewLang);
  const initiatives = Array.isArray(values?.initiatives)
    ? values.initiatives
    : [];

  return (
    <Card
      as="section"
      aria-labelledby="page-safe-preview-heading"
      variant="default"
      padding="md"
      className="space-y-5 rounded-sm border-2 border-bronze/40 bg-ivory heritage-card-shadow"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bronze/25 pb-4">
        <div>
          <h2
            id="page-safe-preview-heading"
            className={cn(
              'font-heading text-xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminPortal.pages.preview.heading')}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-charcoal/80">
            <Badge variant="outline">
              {t('adminPortal.pages.preview.slugLabel')}: /{values?.slug || '—'}
            </Badge>
            <Badge variant="accent" lang={language}>
              {t('adminPortal.pages.preview.statusNote')}:{' '}
              {t(`adminPortal.pages.statuses.${status}`)}
            </Badge>
          </div>
        </div>

        <div
          role="group"
          aria-label={t('adminPortal.pages.preview.langSwitchLabel')}
          className="flex items-center gap-2"
        >
          <Button
            type="button"
            variant={previewLang === 'en' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setPreviewLang('en')}
          >
            {t('adminPortal.pages.preview.langEn')}
          </Button>
          <Button
            type="button"
            variant={previewLang === 'gu' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setPreviewLang('gu')}
          >
            {t('adminPortal.pages.preview.langGu')}
          </Button>
        </div>
      </div>

      <StatusState
        variant="info"
        message={t('adminPortal.pages.preview.banner')}
        lang={language}
        className="rounded-sm border-bronze/30 bg-sandstone/40 p-4 sm:p-4"
      />

      <div
        lang={previewLang}
        className="space-y-6 rounded-sm border border-bronze/25 bg-ivory-surface p-5 sm:p-6"
      >
        <header className="space-y-2 border-b border-bronze/20 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={cn(
                'font-heading text-2xl font-semibold text-burgundy-dark sm:text-3xl',
                isPreviewGu && 'font-gujarati-heading'
              )}
            >
              {titleState.hasValue
                ? titleState.text
                : t('adminPortal.pages.preview.missingPlaceholder')}
            </h3>
            {!titleState.hasValue && (
              <Badge variant="accent" lang={language}>
                {t('adminPortal.pages.preview.missingTranslationBadge')}
              </Badge>
            )}
          </div>

          {subtitleState.hasValue ? (
            <p
              className={cn(
                'text-sm leading-relaxed text-charcoal/80 sm:text-base',
                isPreviewGu && 'font-gujarati-body'
              )}
            >
              {subtitleState.text}
            </p>
          ) : (
            <p className="text-xs text-charcoal/60">
              {t('adminPortal.pages.preview.emptyContentNote')}
            </p>
          )}
        </header>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={cn(
                'text-base leading-relaxed text-charcoal/90',
                isPreviewGu && 'font-gujarati-body leading-loose'
              )}
            >
              {introState.hasValue
                ? introState.text
                : t('adminPortal.pages.preview.missingPlaceholder')}
            </p>
            {!introState.hasValue && (
              <Badge variant="accent" lang={language}>
                {t('adminPortal.pages.preview.missingTranslationBadge')}
              </Badge>
            )}
          </div>
        </div>

        {(estYearState.hasValue || historyState.hasValue) && (
          <div className="grid grid-cols-1 gap-4 border-t border-bronze/20 pt-4 md:grid-cols-12">
            <div className="rounded-sm border border-bronze/20 bg-ivory p-4 md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-burgundy">
                {t('adminPortal.pages.preview.establishmentTitle')}
              </p>
              <p
                className={cn(
                  'mt-2 text-sm text-charcoal',
                  isPreviewGu && 'font-gujarati-body'
                )}
              >
                {estYearState.hasValue
                  ? estYearState.text
                  : t('adminPortal.pages.preview.emptyContentNote')}
              </p>
            </div>

            <div className="rounded-sm border border-bronze/20 bg-ivory p-4 md:col-span-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-burgundy">
                {t('adminPortal.pages.preview.historyTitle')}
              </p>
              <p
                className={cn(
                  'mt-2 whitespace-pre-line text-sm leading-relaxed text-charcoal/90',
                  isPreviewGu && 'font-gujarati-body leading-loose'
                )}
              >
                {historyState.hasValue
                  ? historyState.text
                  : t('adminPortal.pages.preview.missingPlaceholder')}
              </p>
            </div>
          </div>
        )}

        {(visionState.hasValue || missionState.hasValue || valuesState.hasValue) && (
          <div className="grid grid-cols-1 gap-4 border-t border-bronze/20 pt-4 md:grid-cols-3">
            {[
              {
                key: 'vision',
                label: t('adminPortal.pages.preview.visionTitle'),
                state: visionState,
              },
              {
                key: 'mission',
                label: t('adminPortal.pages.preview.missionTitle'),
                state: missionState,
              },
              {
                key: 'values',
                label: t('adminPortal.pages.preview.valuesTitle'),
                state: valuesState,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="space-y-1.5 rounded-sm border border-bronze/20 bg-ivory p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-burgundy">
                    {item.label}
                  </p>
                  {!item.state.hasValue && (
                    <Badge variant="accent" lang={language}>
                      {t('adminPortal.pages.preview.missingTranslationBadge')}
                    </Badge>
                  )}
                </div>
                <p
                  className={cn(
                    'text-sm leading-relaxed text-charcoal/90',
                    isPreviewGu && 'font-gujarati-body leading-loose'
                  )}
                >
                  {item.state.hasValue
                    ? item.state.text
                    : t('adminPortal.pages.preview.missingPlaceholder')}
                </p>
              </div>
            ))}
          </div>
        )}

        {initiatives.length > 0 && (
          <div className="space-y-3 border-t border-bronze/20 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-burgundy">
              {t('adminPortal.pages.preview.initiativesTitle')}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {initiatives.map((init, idx) => {
                const initTitle = resolvePreviewText(init.title, previewLang);
                const initDesc = resolvePreviewText(
                  init.description,
                  previewLang
                );

                return (
                  <div
                    key={`${init.key || 'init'}-${idx}`}
                    className="space-y-1.5 rounded-sm border border-bronze/20 bg-ivory p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4
                        className={cn(
                          'font-heading text-lg font-semibold text-charcoal',
                          isPreviewGu && 'font-gujarati-heading'
                        )}
                      >
                        {initTitle.hasValue
                          ? initTitle.text
                          : t('adminPortal.pages.preview.missingPlaceholder')}
                      </h4>
                      {(!initTitle.hasValue || !initDesc.hasValue) && (
                        <Badge variant="accent" lang={language}>
                          {t('adminPortal.pages.preview.missingTranslationBadge')}
                        </Badge>
                      )}
                    </div>
                    <p
                      className={cn(
                        'text-sm leading-relaxed text-charcoal/85',
                        isPreviewGu && 'font-gujarati-body'
                      )}
                    >
                      {initDesc.hasValue
                        ? initDesc.text
                        : t('adminPortal.pages.preview.missingPlaceholder')}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
