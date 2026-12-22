import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageBanner } from '../../components/common/PageBanner.jsx';
import { ResponsiveImage } from '../../components/common/ResponsiveImage.jsx';
import { GalleryLightbox } from '../../components/gallery/GalleryLightbox.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { StatusState } from '../../components/ui/StatusState.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  galleryAlbums as defaultAlbums,
  galleryImages as defaultImages,
  siteSettings,
} from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';

export default function GalleryPage({
  albums = defaultAlbums,
  images = defaultImages,
}) {
  const { language, t, resolveField, toLocalizedPath } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialAlbum = searchParams.get('album') || 'all';
  const [selectedAlbumId, setSelectedAlbumId] = useState(initialAlbum);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const publishedAlbums = useMemo(
    () => albums.filter((album) => album && album.status === 'published'),
    [albums]
  );

  const publishedAlbumIds = useMemo(
    () => new Set(publishedAlbums.map((album) => album._id)),
    [publishedAlbums]
  );

  const visiblePhotos = useMemo(() => {
    const publishedImages = images
      .filter((img) => img && publishedAlbumIds.has(img.albumId))
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

    if (selectedAlbumId === 'all') return publishedImages;
    return publishedImages.filter((img) => img.albumId === selectedAlbumId);
  }, [images, publishedAlbumIds, selectedAlbumId]);

  const handleSelectAlbum = (albumId) => {
    setSelectedAlbumId(albumId);
    setLightboxIndex(null);
    if (albumId === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ album: albumId });
    }
  };

  return (
    <>
      <PageBanner
        title={t('gallery.title')}
        subtitle={t('gallery.subtitle')}
        backgroundImage={siteSettings.bannerImages.diyas}
        lang={language}
        breadcrumbs={[
          { label: t('common.homeBreadcrumb'), to: toLocalizedPath('') },
          { label: t('gallery.title') },
        ]}
      />

      <Section variant="ivory" spacing="lg">
        <Container>
          {publishedAlbums.length > 0 && (
            <div className="mb-8 flex flex-wrap items-center justify-center gap-2.5 border-b border-bronze/20 pb-6">
              <button
                type="button"
                onClick={() => handleSelectAlbum('all')}
                aria-pressed={selectedAlbumId === 'all'}
                className={cn(
                  'min-h-10 border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze',
                  selectedAlbumId === 'all'
                    ? 'border-charcoal bg-charcoal text-ivory'
                    : 'border-bronze/40 bg-sandstone/40 text-charcoal hover:border-bronze'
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
                      'min-h-10 border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze',
                      isSelected
                        ? 'border-charcoal bg-charcoal text-ivory'
                        : 'border-bronze/40 bg-sandstone/40 text-charcoal hover:border-bronze'
                    )}
                  >
                    {albumTitle.text}
                  </button>
                );
              })}
            </div>
          )}

          {visiblePhotos.length === 0 ? (
            <StatusState
              variant="empty"
              title={t('gallery.emptyTitle')}
              message={t('gallery.emptyMessage')}
              lang={language}
            />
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
                    className="flex flex-col justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={caption.text || albumTitle?.text || t('gallery.title')}
                      className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                    >
                      <ResponsiveImage
                        src={photo.url}
                        alt={caption.text || albumTitle?.text || t('gallery.title')}
                        aspect="landscape"
                        placeholderLabel={t('common.photoRequired')}
                        imgClassName="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transform-none"
                        lang={language}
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
                          className="text-sm text-charcoal/85"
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
        </Container>
      </Section>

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
