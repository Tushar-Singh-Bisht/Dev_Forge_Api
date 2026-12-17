import { Migration } from './001_initial_schema';

export const migration002HardeningConstraints: Migration = {
  version: '002_hardening_constraints',
  description: 'Add token_version for immediate access-token revocation and unique goal completion XP index',
  statements: [
    `ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1`,

    `CREATE UNIQUE INDEX IF NOT EXISTS uq_xp_ledger_goal_completion
       ON xp_ledger(user_id, source_type, source_id)
       WHERE source_type = 'goal_completion'`,
  ],
};
