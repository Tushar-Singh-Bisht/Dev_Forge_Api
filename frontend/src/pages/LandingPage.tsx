import { Link, Navigate } from 'react-router-dom';
import {
  Terminal,
  Flame,
  BookOpen,
  Target,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Primitives';

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Structured Learning Diary',
    desc: 'Log daily engineering sessions with language tags, difficulty, mood, hours, and verified reference links.',
  },
  {
    icon: Flame,
    title: 'Deterministic Streak Engine',
    desc: 'Track current and longest consistency streaks computed cleanly across edits and time boundaries.',
  },
  {
    icon: Zap,
    title: 'Auditable XP & Levels',
    desc: 'Earn XP per difficulty and goal completion backed by an immutable XP ledger for zero stat drift.',
  },
  {
    icon: Target,
    title: 'Goals & Milestones',
    desc: 'Break learning roadmaps into trackable milestones, link diary hours, and hit deadlines.',
  },
  {
    icon: BarChart3,
    title: '365-Day Telemetry & Charts',
    desc: 'Visualize coding hours, language mix, difficulty curves, and full-year activity heatmaps.',
  },
  {
    icon: ShieldCheck,
    title: 'Production Security & Export',
    desc: 'Rotating refresh tokens, scrypt hashing, security audit history, and 1-click JSON/CSV exports.',
  },
];

export function LandingPage() {
  const { user, isLoading } = useAuth();

  if (!isLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Terminal className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">DevForge</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="ghost">Sign In</Button>
            </Link>
            <Link to="/register">
              <Button>Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24 space-y-20">
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3.5 py-1 text-xs font-medium text-brand-300">
            Developer Productivity & Learning Telemetry
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Turn daily coding discipline into measurable engineering growth.
          </h1>
          <p className="text-base sm:text-lg text-slate-400">
            DevForge combines a structured learning diary, focus timer, milestone-driven goals,
            deterministic streaks, and visual analytics in one focused workspace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link to="/register">
              <Button size="lg">
                Create Free Account
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="secondary">
                Sign In to Workspace
              </Button>
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-6 bg-slate-900/60 border-slate-800/80 space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-400">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-white">{title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
