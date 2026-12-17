import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { diaryApi, goalsApi } from '../api/endpoints';
import { extractApiErrorMessage } from '../api/client';
import { DiaryEntry, Difficulty, Goal, Mood } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Card, EmptyState, Skeleton } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/FormFields';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { CodingTimerWidget } from '../components/ui/CodingTimerWidget';
import { DiaryEditorModal } from '../components/DiaryEditorModal';

export function DiaryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { setUser } = useAuth();
  const { notify } = useToast();

  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const [mood, setMood] = useState<Mood | ''>('');
  const [sortBy, setSortBy] = useState<'activityDate' | 'codingHours' | 'xpEarned'>('activityDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null);
  const [prefillHours, setPrefillHours] = useState<number | null>(null);
  const [viewingEntry, setViewingEntry] = useState<DiaryEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DiaryEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const [diaryRes, goalsRes] = await Promise.all([
        diaryApi.list({
          search: search || undefined,
          language: language || undefined,
          difficulty: difficulty || undefined,
          mood: mood || undefined,
          sortBy,
          sortOrder,
          page,
          limit: 8,
        }),
        goalsApi.list(),
      ]);
      setEntries(diaryRes.items);
      setTotal(diaryRes.total);
      setTotalPages(diaryRes.totalPages);
      setGoals(goalsRes);
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to load diary entries'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, language, difficulty, mood, sortBy, sortOrder, page, notify]);

  useEffect(() => {
    void fetchEntries();
  }, [fetchEntries]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingEntry(null);
      setPrefillHours(null);
      setEditorOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await diaryApi.remove(deleteTarget.id);
      setUser(res.user);
      notify('Diary entry deleted and XP recalculated.', 'success');
      setDeleteTarget(null);
      void fetchEntries();
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to delete entry'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Learning Diary
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {total} documented engineering sessions
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingEntry(null);
            setPrefillHours(null);
            setEditorOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          New Entry
        </Button>
      </div>

      <CodingTimerWidget
        onLogHours={(hours) => {
          setEditingEntry(null);
          setPrefillHours(hours);
          setEditorOpen(true);
        }}
      />

      {/* Search & Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <Input
              aria-label="Search diary entries"
              placeholder="Search title, notes, or tags..."
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Input
            aria-label="Filter by language"
            placeholder="Language (e.g. TypeScript)"
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Filter by difficulty"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value as Difficulty | '');
              setPage(1);
            }}
          >
            <option value="">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </Select>
          <Select
            aria-label="Filter by mood"
            value={mood}
            onChange={(e) => {
              setMood(e.target.value as Mood | '');
              setPage(1);
            }}
          >
            <option value="">All Moods</option>
            <option value="energized">Energized</option>
            <option value="focused">Focused</option>
            <option value="neutral">Neutral</option>
            <option value="tired">Tired</option>
            <option value="frustrated">Frustrated</option>
          </Select>
          <Select
            aria-label="Sort entries"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(':') as [
                'activityDate' | 'codingHours' | 'xpEarned',
                'asc' | 'desc',
              ];
              setSortBy(col);
              setSortOrder(dir);
              setPage(1);
            }}
          >
            <option value="activityDate:desc">Newest First</option>
            <option value="activityDate:asc">Oldest First</option>
            <option value="codingHours:desc">Most Hours</option>
            <option value="xpEarned:desc">Highest XP</option>
          </Select>
        </div>
      </Card>

      {/* Entries List */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No diary entries match your filters"
          description="Try clearing search filters or log a new learning session to start building momentum."
          action={
            <Button
              onClick={() => {
                setEditingEntry(null);
                setPrefillHours(null);
                setEditorOpen(true);
              }}
            >
              Log Learning Session
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <Card
              key={entry.id}
              className="p-5 hover:border-brand-500/40 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewingEntry(entry)}
                      className="text-left text-base font-semibold text-slate-900 dark:text-white hover:text-brand-500 transition-colors"
                    >
                      {entry.title}
                    </button>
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
                      {entry.difficulty} • +{entry.xpEarned} XP
                    </Badge>
                    <Badge tone="info">{entry.mood}</Badge>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {entry.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {entry.codingHours}h on {entry.activityDate}
                    </span>
                    {entry.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit ${entry.title}`}
                    onClick={() => {
                      setEditingEntry(entry);
                      setPrefillHours(null);
                      setEditorOpen(true);
                    }}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${entry.title}`}
                    className="text-rose-500 hover:text-rose-400"
                    onClick={() => setDeleteTarget(entry)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <DiaryEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        entry={editingEntry}
        goals={goals}
        prefillHours={prefillHours}
        onSaved={({ user }) => {
          setUser(user);
          notify(editingEntry ? 'Learning entry updated!' : 'Learning session logged!', 'success');
          void fetchEntries();
        }}
      />

      <Modal
        open={Boolean(viewingEntry)}
        onClose={() => setViewingEntry(null)}
        title={viewingEntry?.title ?? ''}
        subtitle={
          viewingEntry
            ? `${viewingEntry.programmingLanguage} • ${viewingEntry.codingHours}h • ${viewingEntry.activityDate}`
            : undefined
        }
      >
        {viewingEntry && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="brand">{viewingEntry.difficulty} (+{viewingEntry.xpEarned} XP)</Badge>
              <Badge tone="info">Mood: {viewingEntry.mood}</Badge>
              {viewingEntry.tags.map((t) => (
                <Badge key={t}>#{t}</Badge>
              ))}
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {viewingEntry.description}
            </p>
            {viewingEntry.resources.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reference Links
                </p>
                {viewingEntry.resources.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm text-brand-500 hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    {url}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Learning Entry?"
        message={`Deleting "${deleteTarget?.title}" will reverse its ${deleteTarget?.xpEarned ?? 0} XP and recalculate your streak.`}
        confirmLabel="Delete Entry"
      />
    </div>
  );
}
