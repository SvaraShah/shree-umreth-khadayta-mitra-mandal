import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CommunityCtaSection } from '../../components/common/CommunityCtaSection.jsx';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { SeoHead } from '../../components/common/SeoHead.jsx';
import { GalleryLightbox } from '../../components/gallery/GalleryLightbox.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { usePublicSite } from '../../context/PublicSiteContext.jsx';
import {
  galleryAlbums as defaultAlbums,
  galleryImages as defaultImages,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';

export default function GalleryPage({
  albums: albumsProp,
  images: imagesProp,
}) {
  const { language, isGujarati, t, resolveField, toLocalizedPath } = useLanguage();
  const { settings, galleryData, moduleStates, reloadPublicSite } = usePublicSite();
  const isManagedByContext = albumsProp === undefined && imagesProp === undefined;
  const showLoading = isManagedByContext && moduleStates.gallery === 'loading';
  const showError = isManagedByContext && moduleStates.gallery === 'error';

  const albums =
    albumsProp !== undefined
      ? albumsProp
      : galleryData.albums.length > 0
        ? galleryData.albums
        : defaultAlbums;
  const images =
    imagesProp !== undefined
      ? imagesProp
      : galleryData.images.length > 0
        ? galleryData.images
        : defaultImages;
  const [searchParams, setSearchParams] = useSearchParams();
  const rawAlbumParam = searchParams.get('album') || 'all';
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const publishedAlbums = useMemo(
    () => albums.filter((album) => album && album.status === 'published'),
    [albums]
  );

  const publishedAlbumIds = useMemo(
    () => new Set(publishedAlbums.map((album) => album._id)),
    [publishedAlbums]
  );

  const selectedAlbumId = rawAlbumParam;

  useEffect(() => {
    setLightboxIndex(null);
  }, [rawAlbumParam]);

  const visiblePhotos = useMemo(() => {
    const publishedImages = images
      .filter((img) => img && publishedAlbumIds.has(img.albumId))
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

    if (selectedAlbumId === 'all') return publishedImages;
    return publishedImages.filter((img) => img.albumId === selectedAlbumId);
  }, [images, publishedAlbumIds, selectedAlbumId]);

  const handleSelectAlbum = (albumId) => {
    setLightboxIndex(null);
    if (albumId === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ album: albumId });
    }
  };

  const selectedAlbum =
    selectedAlbumId !== 'all'
      ? publishedAlbums.find((album) => album._id === selectedAlbumId) || null
      : null;
  const seoTitle = selectedAlbum
    ? `${resolveField(selectedAlbum.title, '').text || t('gallery.title')} · ${t('gallery.title')}`
    : t('gallery.title');
  const seoDescription =
    (selectedAlbum &&
      resolveField(selectedAlbum.description, '').text) ||
    t('gallery.subtitle');
  const seoOgImage =
    selectedAlbum?.coverImage?.url ||
    settings.bannerImages.diyas?.url ||
    undefined;

  return (
    <>
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        ogImageUrl={seoOgImage}
      />
      <PageBanner
        title={t('gallery.title')}
        subtitle={t('gallery.subtitle')}
        backgroundImage={settings.bannerImages.diyas?.url}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('gallery.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          {showLoading ? (
            <StatusState
              variant="loading"
              title={t('common.loadingSection')}
              lang={language}
              className="mx-auto max-w-4xl rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
          ) : showError ? (
            <StatusState
              variant="error"
              title={t('common.moduleErrorTitle')}
              message={t('common.moduleErrorMessage')}
              actionLabel={t('common.retry')}
              onAction={reloadPublicSite}
              lang={language}
              className="mx-auto max-w-4xl rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow"
            />
          ) : (
            <>
              {publishedAlbums.length > 0 && (
            <div className="mb-8 flex flex-wrap items-center justify-center gap-2.5 border-b border-bronze/25 pb-6">
              <button
                type="button"
                onClick={() => handleSelectAlbum('all')}
                aria-pressed={selectedAlbumId === 'all'}
                className={cn(
                  'min-h-10 rounded-sm border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                  isGujarati && 'font-gujarati-body',
                  selectedAlbumId === 'all'
                    ? 'border-burgundy bg-burgundy text-ivory'
                    : 'border-bronze/40 bg-ivory-surface text-charcoal hover:border-burgundy hover:text-burgundy'
                )}
              >
                {t('gallery.allAlbums')}
              </button>

              {publishedAlbums.map((album) => {
                const albumTitle = resolveField(album.title);
                const isSelected = selectedAlbumId === album._id;
                return (
                  <button
                    key={album._id}
                    type="button"
                    lang={albumTitle.resolvedLang}
                    onClick={() => handleSelectAlbum(album._id)}
                    aria-pressed={isSelected}
                    className={cn(
                      'min-h-10 rounded-sm border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
                      albumTitle.resolvedLang === 'gu' && 'font-gujarati-body',
                      isSelected
                        ? 'border-burgundy bg-burgundy text-ivory'
                        : 'border-bronze/40 bg-ivory-surface text-charcoal hover:border-burgundy hover:text-burgundy'
                    )}
                  >
                    {albumTitle.text}
                  </button>
                );
              })}
            </div>
          )}

          {visiblePhotos.length === 0 ? (
            <div className="mx-auto max-w-4xl">
              <Card
                variant="default"
                padding="lg"
                className="grid grid-cols-1 gap-6 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow md:grid-cols-12 md:items-center"
              >
                <div className="md:col-span-5">
                  <div className="flex aspect-[16/10] flex-col items-center justify-center rounded-sm border border-bronze/25 bg-sandstone/40 p-6 text-center">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="mb-2.5 h-9 w-9 text-burgundy/75"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="1.5" />
                      <circle cx="8.5" cy="10" r="1.5" />
                      <path d="M21 16l-5-4.5-4.5 4-3-2.5L3 17.5" />
                    </svg>
                    <Badge variant="outline" lang={language}>
                      {t('home.galleryHighlight.comingSoonBadge')}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-3 md:col-span-7">
                  <Badge variant="burgundy" lang={language}>
                    {t('home.galleryHighlight.comingSoonBadge')}
                  </Badge>
                  <h2
                    className={cn(
                      'font-heading text-2xl font-semibold text-burgundy-dark',
                      isGujarati && 'font-gujarati-heading'
                    )}
                  >
                    {t('gallery.emptyTitle')}
                  </h2>
                  <p
                    className={cn(
                      'text-sm leading-relaxed text-charcoal/80 sm:text-base',
                      isGujarati && 'font-gujarati-body leading-loose'
                    )}
                  >
                    {t('gallery.emptyMessage')}
                  </p>
                </div>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visiblePhotos.map((photo, index) => {
                const caption = resolveField(photo.caption, '');
                const album = publishedAlbums.find((item) => item._id === photo.albumId);
                const albumTitle = album ? resolveField(album.title) : null;

                return (
                  <Card
                    key={photo._id}
                    as="article"
                    variant="default"
                    padding="sm"
                    interactive
                    className="flex flex-col justify-between gap-3 rounded-sm border-bronze/30 bg-ivory-surface heritage-card-shadow hover:border-burgundy/45"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={caption.text || albumTitle?.text || t('gallery.title')}
                      className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                    >
                      <ResponsiveImage
                        src={photo.url}
                        alt={caption.text || albumTitle?.text || t('gallery.title')}
                        aspect="landscape"
                        placeholderLabel={t('common.photoRequired')}
                        imgClassName="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transform-none"
                        lang={language}
                        className="rounded-sm border-0"
                      />
                    </button>

                    <div className="space-y-1.5 px-1 pb-1">
                      {albumTitle && (
                        <Badge variant="outline" lang={albumTitle.resolvedLang}>
                          {albumTitle.text}
                        </Badge>
                      )}
                      {caption.text && (
                        <p
                          lang={caption.resolvedLang}
                          className={cn(
                            'text-sm text-charcoal/85',
                            caption.resolvedLang === 'gu' && 'font-gujarati-body leading-relaxed'
                          )}
                        >
                          {caption.text}
                        </p>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
            </>
          )}
        </Container>
      </Section>

      <CommunityCtaSection
        variant="sandstone"
        bordered
        eyebrow={t('home.galleryHighlight.eyebrow')}
        title={t('gallery.ctaTitle')}
        description={t('gallery.ctaDescription')}
        primaryAction={{
          to: toLocalizedPath('/events'),
          label: t('home.eventsSection.viewAll'),
        }}
        secondaryAction={{
          to: toLocalizedPath('/contact'),
          label: t('about.ctaContact'),
        }}
      />

      {lightboxIndex !== null && visiblePhotos.length > 0 && (
        <GalleryLightbox
          photos={visiblePhotos}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onPrev={() =>
            setLightboxIndex((prev) => (prev - 1 + visiblePhotos.length) % visiblePhotos.length)
          }
          onNext={() => setLightboxIndex((prev) => (prev + 1) % visiblePhotos.length)}
        />
      )}
    </>
  );
}
