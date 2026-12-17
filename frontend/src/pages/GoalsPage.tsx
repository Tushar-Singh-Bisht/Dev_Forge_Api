import React, { useCallback, useEffect, useState } from 'react';
import {
  Target,
  Plus,
  CheckSquare,
  Square,
  Trash2,
  Calendar,
  Clock,
} from 'lucide-react';
import { goalsApi } from '../api/endpoints';
import { extractApiErrorMessage } from '../api/client';
import { Goal, GoalPriority, GoalStatus } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Card, EmptyState, Skeleton } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/FormFields';
import { ConfirmDialog, Modal } from '../components/ui/Modal';

export function GoalsPage() {
  const { setUser } = useAuth();
  const { notify } = useToast();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [statusFilter, setStatusFilter] = useState<GoalStatus | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Backend');
  const [priority, setPriority] = useState<GoalPriority>('medium');
  const [targetHours, setTargetHours] = useState('20');
  const [deadline, setDeadline] = useState('');
  const [milestonesRaw, setMilestonesRaw] = useState('');
  const [saving, setSaving] = useState(false);

  const [newMilestoneByGoal, setNewMilestoneByGoal] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchGoals = useCallback(async () => {
    setLoading(true);
    try {
      const data = await goalsApi.list(
        statusFilter === 'all' ? undefined : { status: statusFilter }
      );
      setGoals(data);
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to load goals'), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, notify]);

  useEffect(() => {
    void fetchGoals();
  }, [fetchGoals]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const milestones = milestonesRaw
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean);
      await goalsApi.create({
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || 'general',
        priority,
        targetHours: targetHours ? Number(targetHours) : null,
        deadline: deadline || null,
        milestones,
      });
      notify('Goal created!', 'success');
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setMilestonesRaw('');
      void fetchGoals();
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to create goal'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = async (goalId: string, milestoneId: string, nextCompleted: boolean) => {
    try {
      const res = await goalsApi.toggleMilestone(goalId, milestoneId, nextCompleted);
      setUser(res.user);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? res.goal : g)));
      if (res.bonusAwarded) {
        notify('Goal completed! +50 XP completion bonus awarded.', 'success');
      }
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to update milestone'), 'error');
    }
  };

  const handleAddMilestone = async (goalId: string) => {
    const text = (newMilestoneByGoal[goalId] ?? '').trim();
    if (!text) return;
    try {
      const updated = await goalsApi.addMilestone(goalId, text);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      setNewMilestoneByGoal((prev) => ({ ...prev, [goalId]: '' }));
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to add milestone'), 'error');
    }
  };

  const handleStatusChange = async (goalId: string, status: GoalStatus) => {
    try {
      const res = await goalsApi.update(goalId, { status });
      setUser(res.user);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? res.goal : g)));
      if (res.bonusAwarded) {
        notify('Goal completed! +50 XP bonus awarded.', 'success');
      } else {
        notify(`Goal marked as ${status}.`, 'info');
      }
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to update goal status'), 'error');
    }
  };

  const handleDeleteGoal = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await goalsApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      notify('Goal deleted.', 'success');
      void fetchGoals();
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to delete goal'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Learning Goals
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track structured engineering milestones and earn +50 XP upon goal completion.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          New Goal
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'active', 'completed', 'paused', 'archived'] as const).map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={statusFilter === tab ? 'primary' : 'secondary'}
            onClick={() => setStatusFilter(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals found"
          description="Create a goal with concrete milestones to guide your daily learning sessions."
          action={<Button onClick={() => setCreateOpen(true)}>Create First Goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {goals.map((goal) => (
            <Card key={goal.id} className="p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {goal.title}
                      </h2>
                      <Badge
                        tone={
                          goal.status === 'completed'
                            ? 'success'
                            : goal.status === 'paused'
                              ? 'warning'
                              : 'brand'
                        }
                      >
                        {goal.status}
                      </Badge>
                      <Badge
                        tone={
                          goal.priority === 'high'
                            ? 'danger'
                            : goal.priority === 'medium'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {goal.priority}
                      </Badge>
                    </div>
                    {goal.description && (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {goal.description}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${goal.title}`}
                    className="text-rose-500 hover:text-rose-400"
                    onClick={() => setDeleteTarget(goal)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Progress: {goal.progress}%</span>
                    <span className="inline-flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {goal.loggedHours}h{goal.targetHours ? ` / ${goal.targetHours}h` : ''}
                      </span>
                      {goal.deadline && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {goal.deadline}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>

                {/* Milestones */}
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Milestones ({goal.milestones.filter((m) => m.isCompleted).length}/
                    {goal.milestones.length})
                  </p>
                  {goal.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToggleMilestone(goal.id, m.id, !m.isCompleted)}
                      className="w-full flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      {m.isCompleted ? (
                        <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span
                        className={
                          m.isCompleted
                            ? 'line-through text-slate-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }
                      >
                        {m.title}
                      </span>
                    </button>
                  ))}

                  <div className="flex gap-2 pt-1">
                    <Input
                      aria-label={`Add milestone to ${goal.title}`}
                      placeholder="Add milestone..."
                      value={newMilestoneByGoal[goal.id] ?? ''}
                      onChange={(e) =>
                        setNewMilestoneByGoal((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAddMilestone(goal.id);
                        }
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleAddMilestone(goal.id)}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                <span className="text-xs text-slate-500">Category: {goal.category}</span>
                <div className="flex gap-2">
                  {goal.status !== 'completed' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleStatusChange(goal.id, 'completed')}
                    >
                      Mark Completed
                    </Button>
                  )}
                  {goal.status === 'active' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleStatusChange(goal.id, 'paused')}
                    >
                      Pause
                    </Button>
                  )}
                  {goal.status === 'paused' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleStatusChange(goal.id, 'active')}
                    >
                      Resume
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Learning Goal"
        subtitle="Break a major engineering target into trackable milestones."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Goal Title"
            placeholder="e.g. Master Distributed Systems & PostgreSQL"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={2}
          />
          <Textarea
            label="Description"
            placeholder="Why does this goal matter and what does done look like?"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as GoalPriority)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Target Hours"
              type="number"
              min="1"
              step="1"
              value={targetHours}
              onChange={(e) => setTargetHours(e.target.value)}
            />
            <Input
              label="Deadline (optional)"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <Textarea
            label="Initial Milestones (one per line)"
            placeholder={'Design schema migrations\nImplement integration tests\nDeploy via Docker'}
            rows={3}
            value={milestonesRaw}
            onChange={(e) => setMilestonesRaw(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Goal
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteGoal}
        loading={deleting}
        title="Delete Goal?"
        message={`Remove "${deleteTarget?.title}" and its milestones? Linked diary entries will remain intact.`}
        confirmLabel="Delete Goal"
      />
    </div>
  );
}
