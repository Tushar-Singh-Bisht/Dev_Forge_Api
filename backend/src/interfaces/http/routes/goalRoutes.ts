import { Router } from 'express';
import { GoalService } from '../../../application/services/goalService';
import { TokenService } from '../../../application/ports/security';
import { getRequestMetadata, requireAuth } from '../middleware/auth';
import {
  asyncHandler,
  validateBody,
  validateParams,
  validateQuery,
} from '../middleware/validate';
import {
  createGoalSchema,
  createMilestoneSchema,
  listGoalsQuerySchema,
  milestoneParamSchema,
  toggleMilestoneSchema,
  updateGoalSchema,
  uuidParamSchema,
} from '../validators/schemas';

export function createGoalRouter(
  goalService: GoalService,
  tokenService: TokenService
): Router {
  const router = Router();
  const authenticate = requireAuth(tokenService);

  router.use('/goals', authenticate);

  router.post(
    '/goals',
    validateBody(createGoalSchema),
    asyncHandler(async (req, res) => {
      const goal = await goalService.create(
        req.auth!.userId,
        req.body,
        getRequestMetadata(req)
      );
      res.status(201).json({ goal });
    })
  );

  router.get(
    '/goals',
    validateQuery(listGoalsQuerySchema),
    asyncHandler(async (req, res) => {
      const filter = req.query as {
        status?: 'active' | 'completed' | 'paused' | 'archived';
        priority?: 'low' | 'medium' | 'high';
      };
      const goals = await goalService.list(req.auth!.userId, filter);
      res.status(200).json({ goals });
    })
  );

  router.get(
    '/goals/:id',
    validateParams(uuidParamSchema),
    asyncHandler(async (req, res) => {
      const goal = await goalService.getById(req.auth!.userId, req.params.id);
      res.status(200).json({ goal });
    })
  );

  router.put(
    '/goals/:id',
    validateParams(uuidParamSchema),
    validateBody(updateGoalSchema),
    asyncHandler(async (req, res) => {
      const result = await goalService.update(
        req.auth!.userId,
        req.params.id,
        req.body,
        getRequestMetadata(req)
      );
      res.status(200).json(result);
    })
  );

  router.delete(
    '/goals/:id',
    validateParams(uuidParamSchema),
    asyncHandler(async (req, res) => {
      await goalService.delete(req.auth!.userId, req.params.id, getRequestMetadata(req));
      res.status(204).send();
    })
  );

  router.post(
    '/goals/:id/milestones',
    validateParams(uuidParamSchema),
    validateBody(createMilestoneSchema),
    asyncHandler(async (req, res) => {
      const goal = await goalService.addMilestone(
        req.auth!.userId,
        req.params.id,
        req.body.title
      );
      res.status(201).json({ goal });
    })
  );

  router.patch(
    '/goals/:id/milestones/:milestoneId',
    validateParams(milestoneParamSchema),
    validateBody(toggleMilestoneSchema),
    asyncHandler(async (req, res) => {
      const result = await goalService.toggleMilestone(
        req.auth!.userId,
        req.params.id,
        req.params.milestoneId,
        req.body.isCompleted
      );
      res.status(200).json(result);
    })
  );

  router.delete(
    '/goals/:id/milestones/:milestoneId',
    validateParams(milestoneParamSchema),
    asyncHandler(async (req, res) => {
      const goal = await goalService.deleteMilestone(
        req.auth!.userId,
        req.params.id,
        req.params.milestoneId
      );
      res.status(200).json({ goal });
    })
  );

  return router;
}
