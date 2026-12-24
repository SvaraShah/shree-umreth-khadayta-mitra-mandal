import {
  getEnquiryById,
  listEnquiries,
  submitPublicEnquiry,
  updateEnquiry,
} from '../services/enquiryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const postPublicEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await submitPublicEnquiry({
    payload: req.body,
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Enquiry submitted successfully.',
    data: {
      enquiry,
    },
  });
});

export const getEnquiries = asyncHandler(async (req, res) => {
  const result = await listEnquiries(req.validated.query);

  res.status(200).json({
    success: true,
    data: {
      enquiries: result.enquiries,
    },
    meta: {
      pagination: result.pagination,
    },
  });
});

export const getEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await getEnquiryById(req.validated.params.id);

  res.status(200).json({
    success: true,
    data: {
      enquiry,
    },
  });
});

export const patchEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await updateEnquiry({
    enquiryId: req.validated.params.id,
    updates: req.body,
    actorAdmin: req.admin,
    actorPermissions: req.auth?.permissions || [],
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Enquiry updated successfully.',
    data: {
      enquiry,
    },
  });
});
