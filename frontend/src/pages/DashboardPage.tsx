import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Zap,
  Clock,
  BookOpen,
  Target,
  ArrowUpRight,
  Trophy,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { analyticsApi, goalsApi } from '../api/endpoints';
import { extractApiErrorMessage } from '../api/client';
import { DashboardSummary, Goal } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Card, EmptyState, Skeleton } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';

export function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [activeGoals, setActiveGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dash, goals] = await Promise.all([
          analyticsApi.getDashboard(),
          goalsApi.list({ status: 'active' }),
        ]);
        if (!active) return;
        setDashboard(dash);
        setActiveGoals(goals.slice(0, 4));
      } catch (err) {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load dashboard'));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-rose-500 font-medium">{error ?? 'Unable to load dashboard'}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </Card>
    );
  }

  const todayGoalPct = Math.min(
    100,
    Math.round((dashboard.todayHours / Math.max(0.5, dashboard.dailyHourGoal)) * 100)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name ?? 'Developer'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Here is your coding consistency, XP progression, and active roadmap.
          </p>
        </div>
        <Link to="/diary?new=1">
          <Button>+ Log Today&apos;s Session</Button>
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Level & XP
            </span>
            <Zap className="w-4 h-4 text-brand-500" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              Level {dashboard.levelProgress.level}
            </span>
            <span className="text-xs font-mono text-brand-500">
              {dashboard.levelProgress.totalXp} XP
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-500 transition-all"
                style={{ width: `${dashboard.levelProgress.progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {dashboard.levelProgress.xpIntoLevel} / {dashboard.levelProgress.xpRequiredForLevel} XP
              to Level {dashboard.levelProgress.level + 1}
            </p>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Coding Streak
            </span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {dashboard.currentStreak} days
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              Best {dashboard.longestStreak}d
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dashboard.lastActiveDate
              ? `Last logged: ${dashboard.lastActiveDate}`
              : 'Log your first session to start a streak'}
          </p>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Coding Hours
            </span>
            <Clock className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {dashboard.weeklyHours}h <span className="text-sm font-normal text-slate-400">/ 7d</span>
            </span>
            <span className="text-xs text-emerald-500 font-medium">
              {dashboard.todayHours}h today
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${todayGoalPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Daily target: {dashboard.dailyHourGoal}h ({todayGoalPct}%) • Total: {dashboard.totalHours}h
            </p>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Entries & Goals
            </span>
            <Target className="w-4 h-4 text-sky-500" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {dashboard.totalEntries}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">diary logs</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dashboard.activeGoalsCount} active goals • {dashboard.completedGoalsCount} completed
          </p>
        </Card>
      </div>

      {/* 14-day chart + Active Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                14-Day Coding Velocity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily coding hours logged across your diary
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-400"
            >
              Full Analytics <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboard.weeklySeries}>
                <defs>
                  <linearGradient id="dashHoursFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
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
                  name="Hours"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#dashHoursFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Active Goals
            </h2>
            <Link
              to="/goals"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-400"
            >
              Manage <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {activeGoals.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No active goals"
              description="Set a structured learning goal to track milestones and earn +50 XP on completion."
              action={
                <Link to="/goals">
                  <Button size="sm">Create Goal</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {activeGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                      {goal.title}
                    </span>
                    <Badge tone={goal.priority === 'high' ? 'danger' : goal.priority === 'medium' ? 'warning' : 'neutral'}>
                      {goal.priority}
                    </Badge>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{goal.progress}% complete</span>
                    <span>{goal.loggedHours}h logged</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Diary Entries + XP Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Learning Entries
            </h2>
            <Link
              to="/diary"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-400"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {dashboard.recentEntries.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="Your learning diary is empty"
              description="Log your first coding session to earn XP and ignite your daily streak."
              action={
                <Link to="/diary?new=1">
                  <Button size="sm">Log First Session</Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {dashboard.recentEntries.map((entry) => (
                <div key={entry.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {entry.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {entry.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge tone="brand">{entry.programmingLanguage}</Badge>
                      <Badge
                        tone={
                          entry.difficulty === 'hard'
                            ? 'danger'
                            : entry.difficulty === 'medium'
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {entry.difficulty}
                      </Badge>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {entry.activityDate} • {entry.codingHours}h
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-emerald-500">
                    +{entry.xpEarned} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent XP Activity
          </h2>
          {dashboard.recentXpEvents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              XP awards from diary entries and completed goals appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {dashboard.recentXpEvents.slice(0, 6).map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start justify-between gap-3 text-xs border-b border-slate-200 dark:border-slate-800 pb-2.5 last:border-none"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-slate-800 dark:text-slate-200 line-clamp-2">{evt.reason}</p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(evt.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-semibold shrink-0 ${
                      evt.deltaXp >= 0 ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {evt.deltaXp >= 0 ? `+${evt.deltaXp}` : evt.deltaXp} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
