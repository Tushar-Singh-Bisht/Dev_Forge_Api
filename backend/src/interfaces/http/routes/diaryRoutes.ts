import { Router } from 'express';
import { DiaryService } from '../../../application/services/diaryService';
import { TokenService } from '../../../application/ports/security';
import { getRequestMetadata, requireAuth } from '../middleware/auth';
import {
  asyncHandler,
  validateBody,
  validateParams,
  validateQuery,
} from '../middleware/validate';
import {
  createDiarySchema,
  listDiaryQuerySchema,
  updateDiarySchema,
  uuidParamSchema,
} from '../validators/schemas';

export function createDiaryRouter(
  diaryService: DiaryService,
  tokenService: TokenService
): Router {
  const router = Router();
  const authenticate = requireAuth(tokenService);

  router.use('/diary', authenticate);

  router.post(
    '/diary',
    validateBody(createDiarySchema),
    asyncHandler(async (req, res) => {
      const headerKey = req.header('idempotency-key');
      const result = await diaryService.create(
        req.auth!.userId,
        {
          ...req.body,
          idempotencyKey: req.body.idempotencyKey ?? headerKey ?? null,
        },
        getRequestMetadata(req)
      );
      res.status(result.deduplicated ? 200 : 201).json({
        entry: result.entry,
        user: result.user,
        deduplicated: result.deduplicated,
      });
    })
  );

  router.get(
    '/diary',
    validateQuery(listDiaryQuerySchema),
    asyncHandler(async (req, res) => {
      const q = req.query as unknown as {
        search?: string;
        language?: string;
        difficulty?: 'easy' | 'medium' | 'hard';
        mood?: 'energized' | 'focused' | 'neutral' | 'tired' | 'frustrated';
        tag?: string;
        goalId?: string;
        fromDate?: string;
        toDate?: string;
        sortBy: 'activityDate' | 'createdAt' | 'codingHours' | 'xpEarned';
        sortOrder: 'asc' | 'desc';
        page: number;
        limit: number;
      };
      const result = await diaryService.list({
        userId: req.auth!.userId,
        ...q,
      });
      res.status(200).json(result);
    })
  );

  router.get(
    '/diary/:id',
    validateParams(uuidParamSchema),
    asyncHandler(async (req, res) => {
      const entry = await diaryService.getById(req.auth!.userId, req.params.id);
      res.status(200).json({ entry });
    })
  );

  router.put(
    '/diary/:id',
    validateParams(uuidParamSchema),
    validateBody(updateDiarySchema),
    asyncHandler(async (req, res) => {
      const result = await diaryService.update(
        req.auth!.userId,
        req.params.id,
        req.body,
        getRequestMetadata(req)
      );
      res.status(200).json(result);
    })
  );

  router.delete(
    '/diary/:id',
    validateParams(uuidParamSchema),
    asyncHandler(async (req, res) => {
      const result = await diaryService.delete(
        req.auth!.userId,
        req.params.id,
        getRequestMetadata(req)
      );
      res.status(200).json(result);
    })
  );

  return router;
}
