import {
  addImagesToAlbum,
  createGalleryAlbum,
  deleteGalleryAlbum,
  deleteGalleryImage,
  getPublicGallery,
  listAdminAlbumImages,
  listAdminGalleryAlbums,
  updateGalleryAlbum,
  updateGalleryImage,
} from '../services/galleryService.js';

export async function getPublicGalleryHandler(_req, res, next) {
  try {
    const data = await getPublicGallery();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listAdminAlbumsHandler(_req, res, next) {
  try {
    const albums = await listAdminGalleryAlbums();
    res.status(200).json({ success: true, data: { albums } });
  } catch (error) {
    next(error);
  }
}

export async function createAlbumHandler(req, res, next) {
  try {
    const album = await createGalleryAlbum({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { album } });
  } catch (error) {
    next(error);
  }
}

export async function updateAlbumHandler(req, res, next) {
  try {
    const album = await updateGalleryAlbum({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { album } });
  } catch (error) {
    next(error);
  }
}

export async function deleteAlbumHandler(req, res, next) {
  try {
    const result = await deleteGalleryAlbum({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function listAlbumImagesHandler(req, res, next) {
  try {
    const images = await listAdminAlbumImages(req.params.id);
    res.status(200).json({ success: true, data: { images } });
  } catch (error) {
    next(error);
  }
}

export async function addAlbumImagesHandler(req, res, next) {
  try {
    const images = await addImagesToAlbum({
      albumId: req.params.id,
      images: req.body.images,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { images } });
  } catch (error) {
    next(error);
  }
}

export async function updateGalleryImageHandler(req, res, next) {
  try {
    const image = await updateGalleryImage({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { image } });
  } catch (error) {
    next(error);
  }
}

export async function deleteGalleryImageHandler(req, res, next) {
  try {
    const result = await deleteGalleryImage({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
