import { Router } from 'express';
import {
  getTasksHandler,
  createTaskHandler,
  updateTaskHandler,
  toggleTaskHandler,
  deleteTaskHandler,
} from './tasks.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.js';
import { bulkTasksSchema, createTaskSchema, updateTaskSchema } from './tasks.schema.js';
import { asyncHandler, currentUserId } from '../../utils/http.js';
import { sendResponse } from '../../utils/apiResponse.js';
import { HttpStatus } from '../../utils/httpStatus.js';
import { bulkTasksService } from './tasks.service.js';

const router = Router();

router.use(authenticate);

router.get('/', getTasksHandler);
router.post('/', validate({ body: createTaskSchema }), createTaskHandler);
router.post(
  '/bulk',
  validate({ body: bulkTasksSchema }),
  asyncHandler(async (req, res) => {
    const data = await bulkTasksService(currentUserId(req), req.body, req.headers['x-timezone'] as string | undefined);
    const n = data.created.length + data.scheduled.length;
    sendResponse({ res, statusCode: HttpStatus.CREATED, message: `${n} ${n === 1 ? 'task' : 'tasks'} added to your day.`, data });
  }),
);
router.patch('/:id', validate({ body: updateTaskSchema }), updateTaskHandler);
router.post('/:id/toggle', toggleTaskHandler);
router.delete('/:id', deleteTaskHandler);

export const taskRoutes = router;