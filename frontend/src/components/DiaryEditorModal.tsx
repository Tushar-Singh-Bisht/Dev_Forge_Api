import React, { useEffect, useState } from 'react';
import { diaryApi } from '../api/endpoints';
import { extractApiErrorMessage } from '../api/client';
import { DiaryEntry, Difficulty, Goal, Mood, SafeUser } from '../types/api';
import { Modal } from './ui/Modal';
import { Input, Select, Textarea } from './ui/FormFields';
import { Button } from './ui/Button';

const LANGUAGES = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Rust',
  'Java',
  'C++',
  'SQL',
  'React',
  'Docker',
  'Other',
];

export function DiaryEditorModal({
  open,
  onClose,
  entry,
  goals,
  prefillHours,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  entry: DiaryEntry | null;
  goals: Goal[];
  prefillHours?: number | null;
  onSaved: (result: { entry: DiaryEntry; user: SafeUser }) => void;
}) {
  const todayUtc = new Date().toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [programmingLanguage, setProgrammingLanguage] = useState('TypeScript');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [codingHours, setCodingHours] = useState('1.5');
  const [mood, setMood] = useState<Mood>('focused');
  const [tagsRaw, setTagsRaw] = useState('');
  const [resourcesRaw, setResourcesRaw] = useState('');
  const [goalId, setGoalId] = useState('');
  const [activityDate, setActivityDate] = useState(todayUtc);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (entry) {
      setTitle(entry.title);
      setDescription(entry.description);
      setProgrammingLanguage(entry.programmingLanguage);
      setDifficulty(entry.difficulty);
      setCodingHours(String(entry.codingHours));
      setMood(entry.mood);
      setTagsRaw(entry.tags.join(', '));
      setResourcesRaw(entry.resources.join('\n'));
      setGoalId(entry.goalId ?? '');
      setActivityDate(entry.activityDate);
    } else {
      setTitle('');
      setDescription('');
      setProgrammingLanguage('TypeScript');
      setDifficulty('medium');
      setCodingHours(prefillHours ? String(prefillHours) : '1.5');
      setMood('focused');
      setTagsRaw('');
      setResourcesRaw('');
      setGoalId('');
      setActivityDate(todayUtc);
    }
  }, [open, entry, prefillHours, todayUtc]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const hoursNum = Number(codingHours);
    if (!Number.isFinite(hoursNum) || hoursNum <= 0 || hoursNum > 24) {
      setError('Coding hours must be between 0.1 and 24.');
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const resources = resourcesRaw
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        programmingLanguage,
        difficulty,
        codingHours: hoursNum,
        mood,
        tags,
        resources,
        goalId: goalId || null,
        activityDate,
      };

      const res = entry
        ? await diaryApi.update(entry.id, payload)
        : await diaryApi.create({ ...payload, idempotencyKey });

      onSaved(res);
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={entry ? 'Edit Learning Entry' : 'Log Learning Session'}
      subtitle="Easy = 10 XP • Medium = 20 XP • Hard = 40 XP"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400"
          >
            {error}
          </div>
        )}

        <Input
          label="Session Title"
          placeholder="e.g. Implemented rotating JWT refresh tokens"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={2}
        />

        <Textarea
          label="What did you learn or build?"
          placeholder="Capture key concepts, trade-offs, bugs solved, or architecture takeaways..."
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={3}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Language / Stack"
            value={LANGUAGES.includes(programmingLanguage) ? programmingLanguage : 'Other'}
            onChange={(e) => setProgrammingLanguage(e.target.value)}
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </Select>

          <Select
            label="Difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
          >
            <option value="easy">Easy (+10 XP)</option>
            <option value="medium">Medium (+20 XP)</option>
            <option value="hard">Hard (+40 XP)</option>
          </Select>

          <Input
            label="Coding Hours"
            type="number"
            step="0.25"
            min="0.25"
            max="24"
            value={codingHours}
            onChange={(e) => setCodingHours(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Mood"
            value={mood}
            onChange={(e) => setMood(e.target.value as Mood)}
          >
            <option value="energized">Energized</option>
            <option value="focused">Focused</option>
            <option value="neutral">Neutral</option>
            <option value="tired">Tired</option>
            <option value="frustrated">Frustrated</option>
          </Select>

          <Input
            label="Activity Date (UTC)"
            type="date"
            value={activityDate}
            onChange={(e) => setActivityDate(e.target.value)}
            required
          />

          <Select
            label="Linked Goal (optional)"
            value={goalId}
            onChange={(e) => setGoalId(e.target.value)}
          >
            <option value="">None</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </Select>
        </div>

        <Input
          label="Tags (comma-separated)"
          placeholder="auth, sql, algorithms"
          value={tagsRaw}
          onChange={(e) => setTagsRaw(e.target.value)}
        />

        <Textarea
          label="Resource URLs (one https:// link per line)"
          placeholder="https://nodejs.org/api/crypto.html"
          rows={2}
          value={resourcesRaw}
          onChange={(e) => setResourcesRaw(e.target.value)}
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {entry ? 'Save Changes' : 'Save Learning Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
