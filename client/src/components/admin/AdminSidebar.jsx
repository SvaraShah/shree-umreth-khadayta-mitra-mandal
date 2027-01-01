import { Link, NavLink } from 'react-router-dom';
import { OfficialLogoSlot } from '../common/OfficialLogoSlot.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getAuthorizedAdminNavItems } from '../../data/adminNavigation.js';
import { siteSettings } from '../../data/content/mandalContent.js';
import { cn } from '../../utils/cn.js';

const NAV_ICONS = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="0.5" />
      <rect x="14" y="3" width="7" height="5" rx="0.5" />
      <rect x="14" y="12" width="7" height="9" rx="0.5" />
      <rect x="3" y="16" width="7" height="5" rx="0.5" />
    </>
  ),
  pages: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </>
  ),
  enquiries: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </>
  ),
  media: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 15l-5-5L5 20" />
    </>
  ),
  presidents: (
    <>
      <circle cx="12" cy="7" r="4" />
      <path d="M5.5 21a6.5 6.5 0 0 1 13 0" />
    </>
  ),
  committee: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 20a6 6 0 0 1 12 0M15 20a4 4 0 0 1 6 0" />
    </>
  ),
  gallery: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <circle cx="8.5" cy="10.5" r="1.5" />
      <path d="m21 16-5-5-6 6-3-3-4 4" />
    </>
  ),
  events: (
    <>
      <rect x="3" y="4" width="18" height="17" rx="1" />
      <path d="M8 2v4M16 2v4M3 10h18" />
    </>
  ),
  announcements: (
    <>
      <path d="m3 11 14-5v12L3 13v-2Z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </>
  ),
  admins: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  activityLogs: (
    <>
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="0.5" />
      <path d="M9 12h6M9 16h4" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </>
  ),
};

function NavIcon({ itemKey }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {NAV_ICONS[itemKey] || NAV_ICONS.dashboard}
    </svg>
  );
}

/**
 * Renders permission-filtered admin links reused between the desktop sidebar and mobile drawer.
 */
export function AdminSidebarNavList({ onNavigate = null, ariaLabel }) {
  const { isGujarati, t } = useLanguage();
  const { hasPermission } = useAuth();
  const items = getAuthorizedAdminNavItems(hasPermission);

  return (
    <nav aria-label={ariaLabel} className="flex flex-1 flex-col gap-1 px-3 py-4">
      {items.map((item) => (
        <NavLink
          key={item.key}
          to={item.path}
          end={Boolean(item.end)}
          onClick={onNavigate || undefined}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-sm border-l-3 px-3 py-2.5 text-sm transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
              isGujarati ? 'font-gujarati-body leading-snug' : 'font-medium',
              isActive
                ? 'border-burgundy bg-burgundy text-ivory font-semibold'
                : 'border-transparent text-charcoal/85 hover:border-burgundy/40 hover:bg-sandstone/40 hover:text-burgundy-dark'
            )
          }
        >
          <NavIcon itemKey={item.key} />
          <span className="truncate">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * Persistent fixed-width (w-64) desktop sidebar for the Admin Portal.
 */
export function AdminSidebar() {
  const { isGujarati, t, toLocalizedPath } = useLanguage();

  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-bronze/25 lg:bg-ivory-surface">
      <div className="border-b border-bronze/20 px-4 py-4">
        <Link
          to="/admin/dashboard"
          className="flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
        >
          <OfficialLogoSlot
            logoSrc={siteSettings.officialLogoUrl}
            alt={t('brand.name')}
            size="sm"
          />
          <div className="min-w-0">
            <p
              className={cn(
                'truncate font-heading text-base font-semibold leading-tight text-burgundy-dark',
                isGujarati && 'font-gujarati-heading leading-snug'
              )}
            >
              {t('brand.name')}
            </p>
            <p
              className={cn(
                'truncate text-[11px] text-bronze',
                isGujarati
                  ? 'font-gujarati-body'
                  : 'uppercase tracking-[0.14em]'
              )}
            >
              {t('adminAuth.portalLabel')}
            </p>
          </div>
        </Link>
      </div>

      <AdminSidebarNavList ariaLabel={t('adminPortal.sidebarLabel')} />

      <div className="border-t border-bronze/20 px-4 py-4">
        <Link
          to={toLocalizedPath('')}
          className={cn(
            'inline-flex w-full items-center justify-center rounded-sm border border-bronze/35 bg-ivory px-3 py-2 text-xs font-medium text-charcoal transition-colors hover:border-burgundy hover:text-burgundy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
            isGujarati && 'font-gujarati-body'
          )}
        >
          {t('adminPortal.publicWebsiteLink')}
        </Link>
      </div>
    </aside>
  );
}
