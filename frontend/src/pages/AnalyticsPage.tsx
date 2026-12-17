import { useEffect, useState } from 'react';
import { Download, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { analyticsApi, profileApi } from '../api/endpoints';
import { extractApiErrorMessage } from '../api/client';
import { AnalyticsRange, AnalyticsReport } from '../types/api';
import { useToast } from '../context/ToastContext';
import { Card, Skeleton } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';

const HEATMAP_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-slate-200 dark:bg-slate-800/80',
  1: 'bg-emerald-900/50 dark:bg-emerald-900/80',
  2: 'bg-emerald-700/75 dark:bg-emerald-700',
  3: 'bg-emerald-500/85 dark:bg-emerald-500',
  4: 'bg-emerald-400 dark:bg-emerald-400',
};

export function AnalyticsPage() {
  const { notify } = useToast();
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await analyticsApi.getAnalytics(range);
        if (active) setReport(data);
      } catch (err) {
        if (active) notify(extractApiErrorMessage(err, 'Failed to load analytics'), 'error');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [range, notify]);

  const handleExport = async (format: 'json' | 'csv') => {
    setExporting(true);
    try {
      const blob = await profileApi.downloadExport(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `devforge-export.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(`Exported data as ${format.toUpperCase()}`, 'success');
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Export failed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading || !report) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  // Group 365 days into 7-row columns (weeks) for GitHub-style heatmap
  const weeks: Array<typeof report.heatmap365> = [];
  for (let i = 0; i < report.heatmap365.length; i += 7) {
    weeks.push(report.heatmap365.slice(i, i + 7));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Developer Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Time distribution, language mastery, difficulty breakdown, and annual consistency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['7d', '30d', '90d', '1y'] as const).map((r) => (
            <Button
              key={r}
              size="sm"
              variant={range === r ? 'primary' : 'secondary'}
              onClick={() => setRange(r)}
            >
              {r.toUpperCase()}
            </Button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            loading={exporting}
            onClick={() => handleExport('csv')}
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </Button>
          <Button
            size="sm"
            variant="secondary"
            loading={exporting}
            onClick={() => handleExport('json')}
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </Button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Coding Hours ({range})</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {report.summary.totalHours}h
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Sessions Logged</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {report.summary.totalEntries}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">XP Earned ({range})</p>
          <p className="mt-2 text-2xl font-bold text-brand-500">
            +{report.summary.totalXpEarned} XP
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Avg / Active Day</p>
          <p className="mt-2 text-2xl font-bold text-emerald-500">
            {report.summary.averageHoursPerActiveDay}h ({report.summary.activeDays}d)
          </p>
        </Card>
      </div>

      {/* Coding hours time-series */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-brand-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Coding Hours Over Time ({range})
          </h2>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={report.codingHoursSeries}>
              <defs>
                <linearGradient id="analyticsHoursFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => v.slice(5)}
                stroke="#64748b"
                fontSize={11}
              />
              <YAxis stroke="#64748b" fontSize={11} unit="h" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '12px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="hours"
                name="Coding Hours"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#analyticsHoursFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Language & Difficulty Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Hours by Programming Language
          </h2>
          {report.languageBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">No entries in selected range.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.languageBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                  <XAxis dataKey="language" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} unit="h" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="hours" name="Hours" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Difficulty & Mood Distribution
          </h2>
          <div className="space-y-3">
            {report.difficultyBreakdown.map((item) => {
              const totalCount = Math.max(1, report.summary.totalEntries);
              const pct = Math.round((item.count / totalCount) * 100);
              const barColor =
                item.difficulty === 'hard'
                  ? 'bg-rose-500'
                  : item.difficulty === 'medium'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
              return (
                <div key={item.difficulty} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="capitalize font-medium text-slate-700 dark:text-slate-200">
                      {item.difficulty}
                    </span>
                    <span className="text-slate-500">
                      {item.count} entries • {item.hours}h ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Mood Insights
            </p>
            {report.moodBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">Log sessions to see mood correlations.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {report.moodBreakdown.map((m) => (
                  <div
                    key={m.mood}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
                  >
                    <p className="capitalize font-semibold text-slate-800 dark:text-slate-200">
                      {m.mood}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      {m.count}x • {m.avgHours}h avg
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 365-Day Activity Heatmap */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              365-Day Consistency Heatmap
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every cell represents a UTC calendar day over the past year
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span key={lvl} className={`w-3 h-3 rounded-sm ${HEATMAP_COLORS[lvl]}`} />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex gap-1">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((day) => (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.hours}h across ${day.entries} entries`}
                    aria-label={`${day.date}: ${day.hours} hours`}
                    className={`w-3 h-3 rounded-sm ${HEATMAP_COLORS[day.intensity]}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
