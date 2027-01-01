import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { MAX_INITIATIVES } from '../../utils/pageValidation.js';
import { cn } from '../../utils/cn.js';

/**
 * Repeatable ordered initiatives editor (up to 12 items, unique keys, EN/GU titles & descriptions).
 */
export function PageInitiativesEditor({
  initiatives = [],
  disabled = false,
  errors = {},
  language,
  isGujarati,
  t,
  onChange,
}) {
  const handleAdd = () => {
    if (disabled || initiatives.length >= MAX_INITIATIVES) return;
    const next = [
      ...initiatives,
      {
        key: '',
        title: { en: '', gu: '' },
        description: { en: '', gu: '' },
        displayOrder: initiatives.length,
      },
    ];
    onChange(next);
  };

  const handleRemove = (index) => {
    if (disabled) return;
    const next = initiatives
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, displayOrder: idx }));
    onChange(next);
  };

  const handleMove = (index, direction) => {
    if (disabled) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= initiatives.length) return;
    const copy = [...initiatives];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    onChange(copy.map((item, idx) => ({ ...item, displayOrder: idx })));
  };

  const handleFieldChange = (index, field, value, lang = null) => {
    if (disabled) return;
    const next = initiatives.map((item, idx) => {
      if (idx !== index) return item;
      if (lang) {
        return {
          ...item,
          [field]: {
            ...(item[field] || { en: '', gu: '' }),
            [lang]: value,
          },
        };
      }
      return {
        ...item,
        [field]: value,
      };
    });
    onChange(next);
  };

  const inputClass = cn(
    'mt-1 w-full rounded-sm border border-bronze/35 bg-ivory px-3 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy disabled:cursor-not-allowed disabled:opacity-65'
  );

  return (
    <Card
      as="section"
      aria-labelledby="page-initiatives-heading"
      variant="default"
      padding="md"
      className="space-y-5 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-bronze/20 pb-4">
        <div>
          <h2
            id="page-initiatives-heading"
            className={cn(
              'font-heading text-xl font-semibold text-burgundy-dark',
              isGujarati && 'font-gujarati-heading'
            )}
          >
            {t('adminPortal.pages.editor.sections.initiatives.heading')}
          </h2>
          <p
            className={cn(
              'mt-1 text-xs leading-relaxed text-charcoal/75 sm:text-sm',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('adminPortal.pages.editor.sections.initiatives.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant="default" lang={language}>
            {t('adminPortal.pages.editor.sections.initiatives.countLabel')}:{' '}
            {initiatives.length}/{MAX_INITIATIVES}
          </Badge>

          {!disabled && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAdd}
              disabled={initiatives.length >= MAX_INITIATIVES}
            >
              {t('adminPortal.pages.editor.sections.initiatives.addButton')}
            </Button>
          )}
        </div>
      </div>

      {errors.initiatives && (
        <p role="alert" className="text-xs font-medium text-burgundy">
          {errors.initiatives}
        </p>
      )}

      {initiatives.length === 0 ? (
        <p className="rounded-sm border border-bronze/25 bg-sandstone/25 p-4 text-sm text-charcoal/80">
          {t('adminPortal.pages.editor.sections.initiatives.emptyMessage')}
        </p>
      ) : (
        <div className="space-y-4">
          {initiatives.map((item, index) => {
            const keyErr = errors[`initiatives.${index}.key`];
            const titleEnErr = errors[`initiatives.${index}.title.en`];
            const titleGuErr = errors[`initiatives.${index}.title.gu`];
            const descEnErr = errors[`initiatives.${index}.description.en`];
            const descGuErr = errors[`initiatives.${index}.description.gu`];
            const textErr = errors[`initiatives.${index}.text`];

            return (
              <div
                key={`initiative-${index}`}
                className="space-y-4 rounded-sm border border-bronze/30 bg-ivory p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-bronze/15 pb-3">
                  <h3 className="font-heading text-lg font-semibold text-charcoal">
                    {t('adminPortal.pages.editor.sections.initiatives.itemHeading')}{' '}
                    #{index + 1}
                  </h3>

                  {!disabled && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                      >
                        {t('adminPortal.pages.editor.sections.initiatives.moveUp')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === initiatives.length - 1}
                      >
                        {t('adminPortal.pages.editor.sections.initiatives.moveDown')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemove(index)}
                      >
                        {t('adminPortal.pages.editor.sections.initiatives.removeButton')}
                      </Button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`init-${index}-key`}
                      className="block text-xs font-medium text-charcoal/85"
                    >
                      {t('adminPortal.pages.editor.sections.initiatives.keyLabel')} *
                    </label>
                    <input
                      id={`init-${index}-key`}
                      type="text"
                      value={item.key}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(index, 'key', e.target.value)
                      }
                      placeholder={t(
                        'adminPortal.pages.editor.sections.initiatives.keyHint'
                      )}
                      aria-invalid={Boolean(keyErr) || undefined}
                      className={inputClass}
                    />
                    {keyErr && (
                      <p role="alert" className="mt-1 text-xs text-burgundy">
                        {keyErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-charcoal/85">
                      {t('adminPortal.pages.editor.sections.initiatives.orderLabel')}
                    </span>
                    <p className="mt-2.5 text-sm font-medium text-charcoal">
                      #{index + 1}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`init-${index}-title-en`}
                      className="block text-xs font-medium text-charcoal/85"
                    >
                      {t(
                        'adminPortal.pages.editor.sections.initiatives.titleEnLabel'
                      )}
                    </label>
                    <input
                      id={`init-${index}-title-en`}
                      type="text"
                      value={item.title?.en || ''}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(index, 'title', e.target.value, 'en')
                      }
                      className={inputClass}
                    />
                    {titleEnErr && (
                      <p role="alert" className="mt-1 text-xs text-burgundy">
                        {titleEnErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`init-${index}-title-gu`}
                      className="block text-xs font-medium text-charcoal/85"
                    >
                      {t(
                        'adminPortal.pages.editor.sections.initiatives.titleGuLabel'
                      )}
                    </label>
                    <input
                      id={`init-${index}-title-gu`}
                      type="text"
                      value={item.title?.gu || ''}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(index, 'title', e.target.value, 'gu')
                      }
                      className={cn(inputClass, 'font-gujarati-body')}
                    />
                    {titleGuErr && (
                      <p role="alert" className="mt-1 text-xs text-burgundy">
                        {titleGuErr}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`init-${index}-desc-en`}
                      className="block text-xs font-medium text-charcoal/85"
                    >
                      {t(
                        'adminPortal.pages.editor.sections.initiatives.descEnLabel'
                      )}
                    </label>
                    <textarea
                      id={`init-${index}-desc-en`}
                      rows={3}
                      value={item.description?.en || ''}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(
                          index,
                          'description',
                          e.target.value,
                          'en'
                        )
                      }
                      className={inputClass}
                    />
                    {descEnErr && (
                      <p role="alert" className="mt-1 text-xs text-burgundy">
                        {descEnErr}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`init-${index}-desc-gu`}
                      className="block text-xs font-medium text-charcoal/85"
                    >
                      {t(
                        'adminPortal.pages.editor.sections.initiatives.descGuLabel'
                      )}
                    </label>
                    <textarea
                      id={`init-${index}-desc-gu`}
                      rows={3}
                      value={item.description?.gu || ''}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(
                          index,
                          'description',
                          e.target.value,
                          'gu'
                        )
                      }
                      className={cn(inputClass, 'font-gujarati-body')}
                    />
                    {descGuErr && (
                      <p role="alert" className="mt-1 text-xs text-burgundy">
                        {descGuErr}
                      </p>
                    )}
                  </div>
                </div>

                {textErr && (
                  <p role="alert" className="text-xs font-medium text-burgundy">
                    {textErr}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
