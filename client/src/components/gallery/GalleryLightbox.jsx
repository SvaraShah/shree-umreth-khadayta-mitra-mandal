import { useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Accessible keyboard-navigable lightbox modal for full-size gallery inspection.
 */
export function GalleryLightbox({
  photos = [],
  activeIndex = 0,
  onClose,
  onPrev,
  onNext,
}) {
  const { isGujarati, t, resolveField } = useLanguage();
  const closeButtonRef = useRef(null);

  useEffect(() => {
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft' && photos.length > 1) {
        event.preventDefault();
        onPrev();
      } else if (event.key === 'ArrowRight' && photos.length > 1) {
        event.preventDefault();
        onNext();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNext, onPrev, photos.length]);

  const currentPhoto = photos[activeIndex];
  if (!currentPhoto) return null;

  const caption = resolveField(currentPhoto.caption, '');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('gallery.lightboxLabel')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/92 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col gap-4 rounded-sm border border-bronze/40 bg-charcoal p-4 text-ivory shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-ivory/15 pb-3">
          <p className={cn('text-xs font-medium text-sandstone/90', isGujarati && 'font-gujarati-body')}>
            {activeIndex + 1} {t('gallery.imageCounter')} {photos.length}
          </p>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={t('gallery.closeLightbox')}
            className={cn(
              'inline-flex min-h-9 items-center rounded-sm border border-ivory/35 bg-burgundy/80 px-3 py-1 text-xs font-medium text-ivory transition-colors hover:border-ivory hover:bg-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory',
              isGujarati && 'font-gujarati-body'
            )}
          >
            {t('gallery.closeLightbox')} &times;
          </button>
        </div>

        <div className="flex items-center justify-center overflow-hidden rounded-sm bg-charcoal/70">
          {currentPhoto.url ? (
            <img
              src={currentPhoto.url}
              alt={caption.text || t('gallery.title')}
              className="max-h-[68vh] w-auto max-w-full object-contain"
            />
          ) : (
            <div className="flex h-64 w-full items-center justify-center border border-bronze/30 text-sm text-sandstone/80">
              {t('common.photoRequired')}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            lang={caption.resolvedLang}
            className={cn(
              'text-sm text-ivory/90',
              caption.resolvedLang === 'gu' && 'font-gujarati-body'
            )}
          >
            {caption.text}
          </p>

          {photos.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPrev}
                aria-label={t('gallery.previousImage')}
                className={cn(
                  'inline-flex min-h-9 items-center rounded-sm border border-ivory/30 px-3 py-1 text-xs font-medium text-ivory transition-colors hover:border-bronze hover:bg-burgundy/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                &larr; {t('gallery.previousImage')}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label={t('gallery.nextImage')}
                className={cn(
                  'inline-flex min-h-9 items-center rounded-sm border border-ivory/30 px-3 py-1 text-xs font-medium text-ivory transition-colors hover:border-bronze hover:bg-burgundy/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory',
                  isGujarati && 'font-gujarati-body'
                )}
              >
                {t('gallery.nextImage')} &rarr;
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
