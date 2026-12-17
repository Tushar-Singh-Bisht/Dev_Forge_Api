import { DbSession } from '../../application/ports/database';
import {
  CreateGoalInput,
  GoalRepository,
  UpdateGoalInput,
} from '../../application/ports/repositories';
import { Goal, GoalMilestone, GoalPriority, GoalStatus } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';

interface GoalRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  progress: number | string;
  target_hours: number | string | null;
  deadline: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface MilestoneRow {
  id: string;
  goal_id: string;
  title: string;
  is_completed: number | boolean;
  position: number | string;
  created_at: string;
}

function mapMilestone(row: MilestoneRow): GoalMilestone {
  return {
    id: row.id,
    goalId: row.goal_id,
    title: row.title,
    isCompleted: Number(row.is_completed) === 1 || row.is_completed === true,
    position: Number(row.position),
    createdAt: row.created_at,
  };
}

function mapGoal(row: GoalRow, milestones: GoalMilestone[]): Goal {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category,
    priority: row.priority as GoalPriority,
    status: row.status as GoalStatus,
    progress: Number(row.progress),
    targetHours: row.target_hours !== null ? Number(row.target_hours) : null,
    deadline: row.deadline,
    completedAt: row.completed_at,
    milestones,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqlGoalRepository implements GoalRepository {
  constructor(private readonly db: DbSession) {}

  private session(tx?: DbSession): DbSession {
    return tx ?? this.db;
  }

  async create(input: CreateGoalInput, tx?: DbSession): Promise<Goal> {
    const db = this.session(tx);
    await db.execute(
      `INSERT INTO goals (
        id, user_id, title, description, category, priority, status,
        progress, target_hours, deadline, completed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      [
        input.id,
        input.userId,
        input.title,
        input.description,
        input.category,
        input.priority,
        input.status,
        input.progress,
        input.targetHours,
        input.deadline,
        input.createdAt,
        input.createdAt,
      ]
    );

    for (const m of input.milestones) {
      await db.execute(
        `INSERT INTO goal_milestones (id, goal_id, title, is_completed, position, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [m.id, input.id, m.title, m.isCompleted ? 1 : 0, m.position, input.createdAt]
      );
    }

    const created = await this.findById(input.id, input.userId, db);
    if (!created) throw new Error('Goal creation failed unexpectedly');
    return created;
  }

  async findById(id: string, userId: string, tx?: DbSession): Promise<Goal | null> {
    const db = this.session(tx);
    const res = await db.query<GoalRow>('SELECT * FROM goals WHERE id = ? AND user_id = ?', [
      id,
      userId,
    ]);
    if (!res.rows[0]) return null;

    const mRes = await db.query<MilestoneRow>(
      'SELECT * FROM goal_milestones WHERE goal_id = ? ORDER BY position ASC, created_at ASC',
      [id]
    );
    return mapGoal(res.rows[0], mRes.rows.map(mapMilestone));
  }

  async listByUser(
    userId: string,
    filter?: { status?: GoalStatus; priority?: GoalPriority },
    tx?: DbSession
  ): Promise<Goal[]> {
    const db = this.session(tx);
    const conditions: string[] = ['user_id = ?'];
    const params: unknown[] = [userId];

    if (filter?.status) {
      conditions.push('status = ?');
      params.push(filter.status);
    }
    if (filter?.priority) {
      conditions.push('priority = ?');
      params.push(filter.priority);
    }

    const goalRes = await db.query<GoalRow>(
      `SELECT * FROM goals WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC`,
      params
    );
    if (goalRes.rows.length === 0) return [];

    // Fetch all milestones for matched goals in a single query to avoid N+1
    const goalIds = goalRes.rows.map((g) => g.id);
    const placeholders = goalIds.map(() => '?').join(', ');
    const milestoneRes = await db.query<MilestoneRow>(
      `SELECT * FROM goal_milestones WHERE goal_id IN (${placeholders}) ORDER BY position ASC, created_at ASC`,
      goalIds
    );

    const byGoal = new Map<string, GoalMilestone[]>();
    for (const row of milestoneRes.rows) {
      const list = byGoal.get(row.goal_id) ?? [];
      list.push(mapMilestone(row));
      byGoal.set(row.goal_id, list);
    }

    return goalRes.rows.map((row) => mapGoal(row, byGoal.get(row.id) ?? []));
  }

  async update(
    id: string,
    userId: string,
    input: UpdateGoalInput,
    updatedAt: string,
    tx?: DbSession
  ): Promise<Goal> {
    const db = this.session(tx);
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }
    if (input.category !== undefined) {
      sets.push('category = ?');
      params.push(input.category);
    }
    if (input.priority !== undefined) {
      sets.push('priority = ?');
      params.push(input.priority);
    }
    if (input.status !== undefined) {
      sets.push('status = ?');
      params.push(input.status);
    }
    if (input.progress !== undefined) {
      sets.push('progress = ?');
      params.push(input.progress);
    }
    if (input.targetHours !== undefined) {
      sets.push('target_hours = ?');
      params.push(input.targetHours);
    }
    if (input.deadline !== undefined) {
      sets.push('deadline = ?');
      params.push(input.deadline);
    }
    if (input.completedAt !== undefined) {
      sets.push('completed_at = ?');
      params.push(input.completedAt);
    }

    sets.push('updated_at = ?');
    params.push(updatedAt, id, userId);

    const res = await db.execute(
      `UPDATE goals SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`,
      params
    );
    if (res.rowCount === 0) {
      throw new NotFoundError('Goal');
    }
    const updated = await this.findById(id, userId, db);
    if (!updated) throw new NotFoundError('Goal');
    return updated;
  }

  async delete(id: string, userId: string, tx?: DbSession): Promise<void> {
    const res = await this.session(tx).execute('DELETE FROM goals WHERE id = ? AND user_id = ?', [
      id,
      userId,
    ]);
    if (res.rowCount === 0) {
      throw new NotFoundError('Goal');
    }
  }

  async addMilestone(
    goalId: string,
    milestone: Omit<GoalMilestone, 'goalId'>,
    tx?: DbSession
  ): Promise<GoalMilestone> {
    await this.session(tx).execute(
      `INSERT INTO goal_milestones (id, goal_id, title, is_completed, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        milestone.id,
        goalId,
        milestone.title,
        milestone.isCompleted ? 1 : 0,
        milestone.position,
        milestone.createdAt,
      ]
    );
    return { ...milestone, goalId };
  }

  async toggleMilestone(
    milestoneId: string,
    goalId: string,
    isCompleted: boolean,
    tx?: DbSession
  ): Promise<GoalMilestone | null> {
    const db = this.session(tx);
    const res = await db.execute(
      'UPDATE goal_milestones SET is_completed = ? WHERE id = ? AND goal_id = ?',
      [isCompleted ? 1 : 0, milestoneId, goalId]
    );
    if (res.rowCount === 0) return null;

    const rowRes = await db.query<MilestoneRow>('SELECT * FROM goal_milestones WHERE id = ?', [
      milestoneId,
    ]);
    return rowRes.rows[0] ? mapMilestone(rowRes.rows[0]) : null;
  }

  async deleteMilestone(milestoneId: string, goalId: string, tx?: DbSession): Promise<boolean> {
    const res = await this.session(tx).execute(
      'DELETE FROM goal_milestones WHERE id = ? AND goal_id = ?',
      [milestoneId, goalId]
    );
    return res.rowCount > 0;
  }
}
