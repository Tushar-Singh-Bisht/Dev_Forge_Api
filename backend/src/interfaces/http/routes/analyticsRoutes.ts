import { Router } from 'express';
import { AnalyticsRange, AnalyticsService } from '../../../application/services/analyticsService';
import { TokenService } from '../../../application/ports/security';
import { requireAuth } from '../middleware/auth';
import { asyncHandler, validateQuery } from '../middleware/validate';
import { analyticsQuerySchema } from '../validators/schemas';

export function createAnalyticsRouter(
  analyticsService: AnalyticsService,
  tokenService: TokenService
): Router {
  const router = Router();
  const authenticate = requireAuth(tokenService);

  router.get(
    '/dashboard',
    authenticate,
    asyncHandler(async (req, res) => {
      const dashboard = await analyticsService.getDashboard(req.auth!.userId);
      res.status(200).json({ dashboard });
    })
  );

  const handleStats = asyncHandler(async (req, res) => {
    const { range } = req.query as unknown as { range: AnalyticsRange };
    const analytics = await analyticsService.getAnalytics(req.auth!.userId, range);
    res.status(200).json({ analytics });
  });

  router.get('/stats', authenticate, validateQuery(analyticsQuerySchema), handleStats);
  router.get('/analytics', authenticate, validateQuery(analyticsQuerySchema), handleStats);

  return router;
}
