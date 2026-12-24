import {
  createPage,
  getPageById,
  getPublishedPageBySlug,
  listPages,
  softDeletePage,
  updatePage,
} from '../services/pageService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getPublicPage = asyncHandler(async (req, res) => {
  const page = await getPublishedPageBySlug(req.validated.params.slug);

  res.status(200).json({
    success: true,
    data: {
      page,
    },
  });
});

export const getPages = asyncHandler(async (req, res) => {
  const result = await listPages({
    ...req.validated.query,
    actorPermissions: req.auth?.permissions || [],
  });

  res.status(200).json({
    success: true,
    data: {
      pages: result.pages,
    },
    meta: {
      pagination: result.pagination,
    },
  });
});

export const getPage = asyncHandler(async (req, res) => {
  const page = await getPageById(req.validated.params.id);

  res.status(200).json({
    success: true,
    data: {
      page,
    },
  });
});

export const postPage = asyncHandler(async (req, res) => {
  const page = await createPage({
    payload: req.body,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Page created as draft.',
    data: {
      page,
    },
  });
});

export const patchPage = asyncHandler(async (req, res) => {
  const page = await updatePage({
    pageId: req.validated.params.id,
    updates: req.body,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Page updated successfully.',
    data: {
      page,
    },
  });
});

export const deletePage = asyncHandler(async (req, res) => {
  const page = await softDeletePage({
    pageId: req.validated.params.id,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Page soft-deleted successfully.',
    data: {
      page,
    },
  });
});
