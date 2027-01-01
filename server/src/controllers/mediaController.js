import {
  deleteMediaAsset,
  listMediaAssets,
  replaceMediaAssetFile,
  updateMediaAssetMetadata,
  uploadBulkMediaAssets,
  uploadSingleMediaAsset,
} from '../services/mediaService.js';

export async function listMediaHandler(req, res, next) {
  try {
    const result = await listMediaAssets(req.query);
    res.status(200).json({
      success: true,
      data: { assets: result.assets },
      meta: { pagination: result.pagination },
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadSingleMediaHandler(req, res, next) {
  try {
    const asset = await uploadSingleMediaAsset({
      file: req.file,
      category: req.body?.category,
      altEn: req.body?.altEn,
      altGu: req.body?.altGu,
      captionEn: req.body?.captionEn,
      captionGu: req.body?.captionGu,
      actor: req.admin,
      ipAddress: req.ip || '',
    });

    res.status(201).json({
      success: true,
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadBulkMediaHandler(req, res, next) {
  try {
    const assets = await uploadBulkMediaAssets({
      files: req.files,
      category: req.body?.category,
      actor: req.admin,
      ipAddress: req.ip || '',
    });

    res.status(201).json({
      success: true,
      data: { assets },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMediaHandler(req, res, next) {
  try {
    const asset = await updateMediaAssetMetadata({
      id: req.params.id,
      updates: req.body,
      actor: req.admin,
      ipAddress: req.ip || '',
    });

    res.status(200).json({
      success: true,
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
}

export async function replaceMediaHandler(req, res, next) {
  try {
    const asset = await replaceMediaAssetFile({
      id: req.params.id,
      file: req.file,
      actor: req.admin,
      ipAddress: req.ip || '',
    });

    res.status(200).json({
      success: true,
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMediaHandler(req, res, next) {
  try {
    const result = await deleteMediaAsset({
      id: req.params.id,
      actor: req.admin,
      ipAddress: req.ip || '',
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
