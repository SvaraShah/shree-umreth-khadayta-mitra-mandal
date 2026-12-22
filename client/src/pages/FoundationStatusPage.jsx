import { useCallback, useEffect, useState } from 'react';
import { getApiBaseUrl } from '../services/api.js';
import { fetchHealthStatus } from '../services/healthService.js';

const DESIGN_TOKENS = [
  { name: 'Warm Ivory (Primary Background)', hex: '#F7F4EE' },
  { name: 'Charcoal (Primary Text)', hex: '#292820' },
  { name: 'Muted Bronze (Accent)', hex: '#8B7355' },
  { name: 'Sandstone (Secondary Background)', hex: '#E7E0D4' },
];

export default function FoundationStatusPage() {
  const [status, setStatus] = useState('loading');
  const [healthData, setHealthData] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const checkBackendHealth = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');

    try {
      const data = await fetchHealthStatus();
      setHealthData(data);
      setStatus('success');
    } catch (error) {
      setHealthData(null);
      setErrorMessage(error.message || 'Backend health check failed.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    checkBackendHealth();
  }, [checkBackendHealth]);

  return (
    <main className="min-h-screen bg-ivory text-charcoal px-6 py-12 md:px-12">
      <div className="mx-auto max-w-4xl space-y-10">
        <header className="border-b border-bronze/30 pb-8">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-bronze">
            Phase 1 — Foundation & Environment Setup
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Shree Umreth Khadayta Mitra Mandal
          </h1>
          <p
            lang="gu"
            className="mt-2 font-gujarati-heading text-xl font-medium text-bronze sm:text-2xl"
          >
            શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-charcoal/80">
            This foundation screen verifies Vite, Tailwind CSS design tokens,
            React Router, bilingual font rendering, and live REST API
            connectivity before Phase 2 public website development begins.
          </p>
        </header>

        <section
          aria-labelledby="api-health-heading"
          className="border border-bronze/25 bg-sandstone/40 p-6 sm:p-8"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="api-health-heading"
                className="text-2xl font-semibold tracking-tight"
              >
                Backend API Connectivity
              </h2>
              <p className="mt-1 text-xs text-charcoal/70">
                Endpoint: <code className="font-mono">{getApiBaseUrl()}/health</code>
              </p>
            </div>
            <button
              type="button"
              onClick={checkBackendHealth}
              disabled={status === 'loading'}
              className="inline-flex items-center justify-center border border-bronze bg-bronze px-4 py-2 text-sm font-medium text-ivory transition-colors hover:bg-charcoal hover:border-charcoal disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === 'loading' ? 'Checking...' : 'Re-check Connection'}
            </button>
          </div>

          <div className="mt-6 border-t border-bronze/20 pt-5">
            {status === 'loading' && (
              <p className="text-sm text-charcoal/80">
                Connecting to Express backend...
              </p>
            )}

            {status === 'success' && healthData && (
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wider text-charcoal/65">
                    Server Status
                  </dt>
                  <dd className="mt-1 font-medium text-charcoal">
                    {healthData.message}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-charcoal/65">
                    Database Status
                  </dt>
                  <dd className="mt-1 font-medium text-charcoal">
                    {healthData.database || 'unknown'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-charcoal/65">
                    Environment
                  </dt>
                  <dd className="mt-1 font-medium text-charcoal">
                    {healthData.environment || 'development'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-charcoal/65">
                    Checked At
                  </dt>
                  <dd className="mt-1 font-medium text-charcoal">
                    {healthData.timestamp
                      ? new Date(healthData.timestamp).toLocaleString()
                      : 'N/A'}
                  </dd>
                </div>
              </dl>
            )}

            {status === 'error' && (
              <div
                role="alert"
                className="border border-bronze bg-ivory p-4 text-sm text-charcoal"
              >
                <p className="font-medium">Unable to reach backend API</p>
                <p className="mt-1 text-charcoal/80">{errorMessage}</p>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="tokens-heading" className="space-y-4">
          <h2 id="tokens-heading" className="text-2xl font-semibold">
            Approved Visual Design Tokens
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DESIGN_TOKENS.map((token) => (
              <div
                key={token.hex}
                className="flex items-center gap-4 border border-bronze/25 bg-ivory p-4"
              >
                <span
                  aria-hidden="true"
                  className="h-10 w-10 shrink-0 border border-charcoal/20"
                  style={{ backgroundColor: token.hex }}
                />
                <div>
                  <p className="text-sm font-medium text-charcoal">{token.name}</p>
                  <p className="font-mono text-xs text-charcoal/70">{token.hex}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
