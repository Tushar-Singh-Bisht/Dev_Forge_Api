import { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, CheckCircle } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Primitives';

interface TimerState {
  running: boolean;
  accumulatedMs: number;
  startedAtMs: number | null;
}

const STORAGE_KEY = 'devforge_coding_timer';

function loadInitial(): TimerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { running: false, accumulatedMs: 0, startedAtMs: null };
    return JSON.parse(raw) as TimerState;
  } catch {
    return { running: false, accumulatedMs: 0, startedAtMs: null };
  }
}

export function CodingTimerWidget({
  onLogHours,
}: {
  onLogHours: (hours: number) => void;
}) {
  const [state, setState] = useState<TimerState>(loadInitial);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [state.running]);

  const elapsedMs =
    state.accumulatedMs + (state.running && state.startedAtMs ? Math.max(0, now - state.startedAtMs) : 0);
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const formatted = [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');

  const handleToggle = () => {
    const current = Date.now();
    if (state.running) {
      const added = state.startedAtMs ? current - state.startedAtMs : 0;
      setState({ running: false, accumulatedMs: state.accumulatedMs + added, startedAtMs: null });
    } else {
      setNow(current);
      setState({ running: true, accumulatedMs: state.accumulatedMs, startedAtMs: current });
    }
  };

  const handleReset = () => {
    setState({ running: false, accumulatedMs: 0, startedAtMs: null });
  };

  const handleCommit = () => {
    const decimalHours = Math.max(0.25, Number((elapsedMs / 3_600_000).toFixed(2)));
    handleReset();
    onLogHours(decimalHours);
  };

  return (
    <Card className="p-4 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-brand-500/10 via-slate-900/0 to-emerald-500/10">
      <div className="flex items-center gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Focus Session Timer
          </p>
          <p className="font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatted}
          </p>
        </div>
        {state.running && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Tracking
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={state.running ? 'secondary' : 'primary'}
          onClick={handleToggle}
        >
          {state.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {state.running ? 'Pause' : 'Start Focus'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleReset}
          disabled={elapsedMs === 0}
          aria-label="Reset timer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleCommit}
          disabled={elapsedMs < 1000}
        >
          <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
          Log to Diary
        </Button>
      </div>
    </Card>
  );
}
