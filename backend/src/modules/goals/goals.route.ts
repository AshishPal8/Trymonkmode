import { Router } from 'express';
import {
  getGoalsHandler,
  getGoalDetailHandler,
  createGoalHandler,
  updateGoalHandler,
  deleteGoalHandler,
  createMilestoneHandler,
  updateMilestoneHandler,
  deleteMilestoneHandler,
  reorderMilestonesHandler,
} from './goals.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.js';
import {
  createGoalSchema,
  updateGoalSchema,
  createMilestoneSchema,
  updateMilestoneSchema,
  reorderMilestonesSchema,
  createGoalWithPlanSchema,
} from './goals.schema.js';
import { asyncHandler, currentUserId } from '../../utils/http.js';
import { sendResponse } from '../../utils/apiResponse.js';
import { HttpStatus } from '../../utils/httpStatus.js';
import { assertCanAdd } from '../billing/entitlements.js';
import { createGoalWithPlanService } from './goals.service.js';

const router = Router();

router.use(authenticate);

router.get('/', getGoalsHandler);
router.post('/', validate({ body: createGoalSchema }), createGoalHandler);
router.post(
  '/with-plan',
  validate({ body: createGoalWithPlanSchema }),
  asyncHandler(async (req, res) => {
    await assertCanAdd(req.user!, 'activeGoals');
    const data = await createGoalWithPlanService(currentUserId(req), req.body);
    sendResponse({ res, statusCode: HttpStatus.CREATED, message: 'Goal created with its roadmap! 🎯', data });
  }),
);

// Milestones (registered before '/:id' so the paths don't clash)
router.patch('/milestones/:milestoneId', validate({ body: updateMilestoneSchema }), updateMilestoneHandler);
router.delete('/milestones/:milestoneId', deleteMilestoneHandler);

router.get('/:id', getGoalDetailHandler);
router.patch('/:id', validate({ body: updateGoalSchema }), updateGoalHandler);
router.delete('/:id', deleteGoalHandler);
router.post('/:id/milestones', validate({ body: createMilestoneSchema }), createMilestoneHandler);
router.put('/:id/milestones/order', validate({ body: reorderMilestonesSchema }), reorderMilestonesHandler);

export const goalRoutes = router;
