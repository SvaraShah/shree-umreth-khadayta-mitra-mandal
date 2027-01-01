import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';

const SUPER_ADMIN = {
  id: '507f1f77bcf86cd799439011',
  fullName: 'Super Admin User',
  email: 'super@mandal.org',
  isActive: true,
  onboardingStatus: 'completed',
  role: {
    id: 'role-super',
    name: 'super_admin',
    displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
    permissions: Object.values(ADMIN_PERMISSIONS),
  },
};

function makeAxiosError({ config, status, data, message = 'Request failed' }) {
  const err = new Error(message);
  err.config = config;
  err.response = { status, data, headers: {}, config };
  return err;
}

describe('Workstream 3 Media Library & Settings Media Picker UI', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    window.localStorage.clear();
    resetAuthBridge();
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:mock-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
    window.localStorage.clear();
  });

  it('lists Media Library assets, uploads a device image, edits metadata, and handles 409 delete conflict', async () => {
    let assets = [
      {
        id: 'asset-1',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/sample.png',
        publicId: 'shree-umreth-mandal/banners/sample',
        folder: 'shree-umreth-mandal/banners',
        category: 'banners',
        alt: { en: 'Existing Banner', gu: 'બેનર' },
        caption: { en: '', gu: '' },
        originalFilename: 'sample.png',
        bytes: 20480,
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ];

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: SUPER_ADMIN },
          },
        };
      }

      if (config.url === '/media' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { assets },
            meta: {
              pagination: { page: 1, limit: 24, total: assets.length, totalPages: 1 },
            },
          },
        };
      }

      if (config.url === '/media/upload' && config.method === 'post') {
        const uploaded = {
          id: 'asset-2',
          url: 'https://res.cloudinary.com/demo/image/upload/v1/uploaded.png',
          publicId: 'shree-umreth-mandal/general/uploaded',
          folder: 'shree-umreth-mandal/general',
          category: 'general',
          alt: { en: 'New Photo', gu: '' },
          caption: { en: '', gu: '' },
          originalFilename: 'device-photo.png',
          bytes: 4096,
          createdAt: '2026-12-02T10:00:00.000Z',
        };
        assets = [uploaded, ...assets];
        return {
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
          data: { success: true, data: { asset: uploaded } },
        };
      }

      if (config.url === '/media/asset-1' && config.method === 'delete') {
        throw makeAxiosError({
          config,
          status: 409,
          data: {
            message:
              'Cannot delete media asset because it is currently referenced by: settings.heroBanner.',
          },
        });
      }

      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/media']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('sample.png', {}, { timeout: 4000 })
    ).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Select Photos from Device/i);
    const mockFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'device-photo.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [mockFile] } });

    fireEvent.click(
      await screen.findByRole('button', { name: /Upload to Media Library/i })
    );

    expect(
      await screen.findByText(/Image upload completed and saved to Media Library/i)
    ).toBeInTheDocument();
    expect(await screen.findByText('device-photo.png')).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole('button', { name: /^Delete$/i });
    fireEvent.click(deleteButtons[1]);

    expect(
      await screen.findByText(/currently referenced by: settings\.heroBanner/i)
    ).toBeInTheDocument();
  });

  it('picks a Media Library image inside AdminSettingsPage and submits url + publicId diff', async () => {
    const savedPatches = [];
    const assetToPick = {
      id: 'asset-hero',
      url: 'https://res.cloudinary.com/demo/image/upload/v1/hero-picked.jpg',
      publicId: 'shree-umreth-mandal/banners/hero-picked',
      category: 'banners',
      alt: { en: 'Mandap Hero', gu: 'મંડપ હીરો' },
      originalFilename: 'hero-picked.jpg',
    };

    let currentSettings = {
      key: 'site_settings',
      version: 5,
      mandalName: { en: 'Mandal', gu: 'મંડળ' },
      tagline: { en: 'Tagline', gu: 'ટેગલાઈન' },
      establishmentYear: { en: null, gu: null },
      officialLogo: { url: null, publicId: null, alt: { en: '', gu: '' } },
      heroBanner: { url: null, publicId: null, alt: { en: '', gu: '' } },
      aboutImage: { url: null, publicId: null, alt: { en: '', gu: '' } },
      bannerImages: {
        heritage: { url: null, publicId: null, alt: { en: '', gu: '' } },
        diyas: { url: null, publicId: null, alt: { en: '', gu: '' } },
      },
      contact: {
        address: { en: null, gu: null },
        phone: { en: null, gu: null },
        email: null,
        officeHours: { en: null, gu: null },
        googleMapsUrl: null,
        socialLinks: [],
      },
    };

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: SUPER_ADMIN },
          },
        };
      }
      if (config.url === '/settings' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { settings: currentSettings } },
        };
      }
      if (config.url === '/media' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { assets: [assetToPick] },
            meta: { pagination: { page: 1, limit: 12, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === '/settings' && config.method === 'patch') {
        const body = JSON.parse(config.data);
        savedPatches.push(body);
        currentSettings = {
          ...currentSettings,
          version: 6,
          heroBanner: {
            url: body.heroBanner?.url || null,
            publicId: body.heroBanner?.publicId || null,
            alt: { ...currentSettings.heroBanner.alt, ...(body.heroBanner?.alt || {}) },
          },
        };
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { settings: currentSettings } },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/settings']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const pickButtons = await screen.findAllByRole(
      'button',
      { name: /Choose \/ Upload Image/i },
      { timeout: 4000 }
    );
    // Index 1 corresponds to heroBanner slot
    fireEvent.click(pickButtons[1]);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    fireEvent.click(await screen.findByText('Mandap Hero'));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Website Settings/i }));

    expect(
      await screen.findByText(/Website settings updated successfully/i)
    ).toBeInTheDocument();
    expect(savedPatches[0]).toEqual({
      expectedVersion: 5,
      heroBanner: {
        url: 'https://res.cloudinary.com/demo/image/upload/v1/hero-picked.jpg',
        publicId: 'shree-umreth-mandal/banners/hero-picked',
        alt: { en: 'Mandap Hero', gu: 'મંડપ હીરો' },
      },
    });
  });
});
