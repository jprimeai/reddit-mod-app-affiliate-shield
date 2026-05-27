import './index.css';

import { context, navigateTo, showToast } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { DashboardStats, ScanLogEntry } from '../shared/affiliate.js';
import { dedupeAffiliateMatches } from '../shared/detectAffiliateLinks.js';
import type { SelfCheckResponse } from '../shared/dashboard.js';

type DashboardPayload = {
  stats: DashboardStats;
  publicRulesText: string;
  wikiUrl: string;
  showPublicStats: boolean;
};

const getAppSettingsUrl = (): string =>
  `https://developers.reddit.com/r/${context.subredditName}/apps/${context.appSlug}`;

const confidenceColors: Record<string, string> = {
  high: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30',
  medium: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
  low: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
};

const formatTime = (timestamp: number): string =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));

export const Splash = () => {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkText, setCheckText] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<SelfCheckResponse | null>(null);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const response = await fetch('/api/dashboard');
        if (!response.ok) {
          throw new Error('Failed to load dashboard');
        }
        const data = (await response.json()) as DashboardPayload;
        setDashboard(data);
      } catch (loadError) {
        setError(
          loadError instanceof Error ? loadError.message : 'Unknown error'
        );
      } finally {
        setLoading(false);
      }
    };

    void loadDashboard();
  }, []);

  const runSelfCheck = async () => {
    if (!checkText.trim()) {
      showToast('Paste some text or a URL to check.');
      return;
    }

    setChecking(true);
    setCheckResult(null);

    try {
      const response = await fetch('/api/self-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: checkText }),
      });

      if (!response.ok) {
        throw new Error('Self-check failed');
      }

      const data = (await response.json()) as SelfCheckResponse;
      setCheckResult(data);
    } catch {
      showToast('Self-check failed. Try again.');
    } finally {
      setChecking(false);
    }
  };

  const stats = dashboard?.stats;
  const showDetails = dashboard?.showPublicStats ?? true;
  const maxDomainCount = stats?.topDomains[0]?.count ?? 1;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-orange-50/40 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8">
        <header className="relative overflow-hidden rounded-2xl border border-orange-200/60 bg-gradient-to-br from-orange-500 via-red-500 to-rose-600 p-6 text-white shadow-lg shadow-orange-500/20 dark:border-orange-900/40">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-black/10 blur-2xl" />
          <div className="relative flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm ring-1 ring-white/30">
              <ShieldIcon />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold tracking-tight">
                Affiliate Shield
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-orange-50/90">
                {dashboard?.publicRulesText ??
                  'Detects affiliate links in posts and comments before they become mod headaches.'}
              </p>
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <ActionButton onClick={() => navigateTo(getAppSettingsUrl())}>
              App settings
            </ActionButton>
            {dashboard?.wikiUrl ? (
              <ActionButton onClick={() => navigateTo(dashboard.wikiUrl)}>
                Community rules
              </ActionButton>
            ) : null}
          </div>
        </header>

        <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm backdrop-blur-sm dark:border-gray-700/80 dark:bg-gray-900/80">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              Link self-check
            </h2>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              No action taken
            </span>
          </div>
          <textarea
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm text-gray-900 outline-none ring-orange-500/0 transition focus:border-orange-300 focus:ring-2 focus:ring-orange-500/20 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-100 dark:focus:border-orange-700"
            placeholder="Paste a comment, post body, or URL to check for affiliate links…"
            rows={3}
            value={checkText}
            onChange={(event) => setCheckText(event.target.value)}
          />
          <button
            type="button"
            disabled={checking}
            className="mt-3 inline-flex cursor-pointer items-center justify-center rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-500 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
            onClick={() => void runSelfCheck()}
          >
            {checking ? 'Checking…' : 'Check for affiliate links'}
          </button>

          {checkResult ? (
            <div
              className={`mt-4 rounded-xl border p-4 ${
                checkResult.hasAffiliateLinks
                  ? 'border-red-200 bg-red-50/80 dark:border-red-900/50 dark:bg-red-950/30'
                  : 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/50 dark:bg-emerald-950/30'
              }`}
            >
              <p
                className={`text-sm font-medium ${
                  checkResult.hasAffiliateLinks
                    ? 'text-red-800 dark:text-red-300'
                    : 'text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {checkResult.summary}
              </p>
              {checkResult.matches.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {checkResult.matches.map((match) => (
                    <li
                      key={match.url}
                      className="rounded-lg border border-black/5 bg-white/60 px-3 py-2 text-xs dark:border-white/5 dark:bg-black/20"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <ConfidenceBadge confidence={match.confidence} />
                        <span className="truncate font-mono text-gray-700 dark:text-gray-300">
                          {match.url}
                        </span>
                      </div>
                      {match.cleanedUrl ? (
                        <p className="mt-1 text-gray-500 dark:text-gray-400">
                          Clean: {match.cleanedUrl}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm backdrop-blur-sm dark:border-gray-700/80 dark:bg-gray-900/80">
          <h2 className="mb-4 text-base font-semibold text-gray-900 dark:text-white">
            Moderation overview
          </h2>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((key) => (
                <div
                  key={key}
                  className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800"
                />
              ))}
            </div>
          ) : null}

          {error ? (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : null}

          {stats ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard
                  label="Total scans"
                  value={stats.totalScans}
                  accent="from-blue-500 to-cyan-500"
                />
                <StatCard
                  label="Matches"
                  value={stats.totalMatches}
                  accent="from-amber-500 to-orange-500"
                />
                <StatCard
                  label="Actions"
                  value={stats.totalActions}
                  accent="from-rose-500 to-red-500"
                />
                <StatCard
                  label="This week"
                  value={stats.weekScans ?? 0}
                  sublabel={`${stats.weekActions ?? 0} actions`}
                  accent="from-violet-500 to-purple-500"
                />
              </div>

              {showDetails && stats.topDomains.length > 0 ? (
                <div className="mt-6">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Top affiliate domains
                  </h3>
                  <ul className="space-y-2.5">
                    {stats.topDomains.map((entry) => (
                      <li key={entry.domain}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                            {entry.domain}
                          </span>
                          <span className="ml-2 shrink-0 text-gray-500 dark:text-gray-400">
                            {entry.count}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-500 to-red-500"
                            style={{
                              width: `${Math.max(8, (entry.count / maxDomainCount) * 100)}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {showDetails && stats.recentHits.length > 0 ? (
                <div className="mt-6">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Recent activity
                  </h3>
                  <ul className="space-y-2">
                    {stats.recentHits.map((hit) => (
                      <ActivityRow key={hit.id} hit={hit} />
                    ))}
                  </ul>
                </div>
              ) : null}

              {!showDetails ? (
                <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
                  Detailed stats are hidden by subreddit settings.
                </p>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
};

const ShieldIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className="h-6 w-6 text-white"
    aria-hidden="true"
  >
    <path
      d="M12 2l8 4v6c0 5-3.5 9.5-8 10-4.5-.5-8-5-8-10V6l8-4z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M9 12l2 2 4-4"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const actionChipClassName =
  'inline-flex cursor-pointer rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm ring-1 ring-white/25 transition hover:cursor-pointer hover:bg-white/25 hover:ring-white/40 active:scale-[0.98]';

const ActionButton = ({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) => (
  <button type="button" className={actionChipClassName} onClick={onClick}>
    {children}
  </button>
);

const StatCard = ({
  label,
  value,
  sublabel,
  accent,
}: {
  label: string;
  value: number;
  sublabel?: string;
  accent: string;
}) => (
  <div className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-gray-700/80 dark:bg-gray-800/50">
    <div
      className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${accent}`}
    />
    <div className="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
      {value.toLocaleString()}
    </div>
    <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
    {sublabel ? (
      <div className="mt-0.5 text-[10px] text-gray-400 dark:text-gray-500">
        {sublabel}
      </div>
    ) : null}
  </div>
);

const ConfidenceBadge = ({ confidence }: { confidence: string }) => (
  <span
    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${confidenceColors[confidence] ?? confidenceColors.low}`}
  >
    {confidence}
  </span>
);

const ActivityRow = ({ hit }: { hit: ScanLogEntry }) => {
  const matches = dedupeAffiliateMatches(hit.matches);

  return (
  <li className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3 py-2.5 dark:border-gray-700/60 dark:bg-gray-800/40">
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-medium uppercase tracking-wide text-slate-700 dark:bg-gray-700 dark:text-gray-200">
        {hit.contentType}
      </span>
      <span className="text-gray-500 dark:text-gray-400">
        {formatTime(hit.timestamp)}
      </span>
      <span className="font-medium text-gray-800 dark:text-gray-200">
        {matches.length} match{matches.length === 1 ? '' : 'es'}
      </span>
      {hit.actionTaken ? (
        <span className="text-orange-600 dark:text-orange-400">
          · {hit.actionTaken}
        </span>
      ) : null}
    </div>
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {matches.slice(0, 2).map((match) => (
        <ConfidenceBadge key={match.url} confidence={match.confidence} />
      ))}
    </div>
    <p className="mt-1 truncate font-mono text-[11px] text-gray-500 dark:text-gray-400">
      {matches.map((match) => match.url).join(' · ')}
    </p>
  </li>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
