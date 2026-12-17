import { Router } from 'express';
import { ProfileService } from '../../../application/services/profileService';
import { TokenService } from '../../../application/ports/security';
import { getRequestMetadata, requireAuth } from '../middleware/auth';
import { asyncHandler, validateBody, validateQuery } from '../middleware/validate';
import { exportQuerySchema, updateProfileSchema } from '../validators/schemas';

export function createProfileRouter(
  profileService: ProfileService,
  tokenService: TokenService
): Router {
  const router = Router();
  const authenticate = requireAuth(tokenService);

  router.use('/profile', authenticate);

  router.get(
    '/profile',
    asyncHandler(async (req, res) => {
      const result = await profileService.getProfile(req.auth!.userId);
      res.status(200).json(result);
    })
  );

  router.put(
    '/profile',
    validateBody(updateProfileSchema),
    asyncHandler(async (req, res) => {
      const user = await profileService.updateProfile(
        req.auth!.userId,
        req.body,
        getRequestMetadata(req)
      );
      res.status(200).json({ user });
    })
  );

  router.get(
    '/profile/export',
    validateQuery(exportQuerySchema),
    asyncHandler(async (req, res) => {
      const { format } = req.query as unknown as { format: 'json' | 'csv' };
      const exported = await profileService.exportData(req.auth!.userId, format);
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.status(200).send(exported.body);
    })
  );

  return router;
}
