import { validateBlockedBy } from "./tasks.service.js";
import { isPaidTier } from "../billing/billing.plans.js";
import { UpgradeRequiredError } from "../../utils/errors.js";
import { assertCanAdd } from "../billing/entitlements.js";
import { db } from "../../config/db.js";
import { tasks } from "../../db/schema.js";
import { and, eq } from "drizzle-orm";
import { Request, Response, NextFunction } from "express";
import {
  getTasksService,
  createTaskService,
  updateTaskService,
  toggleTaskService,
  deleteTaskService,
} from "./tasks.service.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { HttpStatus } from "../../utils/httpStatus.js";

export async function getTasksHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const filters = {
      dueDate: req.query.dueDate as string | undefined,
      priority: req.query.priority as string | undefined,
      completed:
        req.query.completed === undefined
          ? undefined
          : req.query.completed === "true",
    };
    const tasks = await getTasksService(req.user!.userId, filters);
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: "Tasks retrieved successfully.",
      data: tasks,
    });
  } catch (error) {
    next(error);
  }
}

export async function createTaskHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const clientTz = req.headers["x-timezone"] as string | undefined;
    if (req.body.recurrence) await assertCanAdd(req.user!, "recurringTasks");
    if (req.body.blockedBy?.length) {
      if (!isPaidTier(req.user!.planTier)) throw new UpgradeRequiredError("Task dependencies are part of Monk Pro.");
      req.body.blockedBy = await validateBlockedBy(req.user!.userId, null, req.body.blockedBy);
    }
    const task = await createTaskService(req.user!.userId, req.body, clientTz);
    return sendResponse({
      res,
      statusCode: HttpStatus.CREATED,
      message: "Task created successfully (+10 XP)!",
      data: task,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateTaskHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = parseInt(req.params.id as string, 10);
    const clientTz = req.headers["x-timezone"] as string | undefined;
    if (req.body.blockedBy?.length) {
      if (!isPaidTier(req.user!.planTier)) throw new UpgradeRequiredError("Task dependencies are part of Monk Pro.");
      req.body.blockedBy = await validateBlockedBy(req.user!.userId, id, req.body.blockedBy);
    }
    // Turning a one-off task into a repeating one counts toward the limit.
    if (req.body.recurrence) {
      const [row] = await db.select({ r: tasks.recurrence }).from(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, req.user!.userId))).limit(1);
      if (row && !row.r) await assertCanAdd(req.user!, "recurringTasks");
    }
    const task = await updateTaskService(
      req.user!.userId,
      id,
      req.body,
      clientTz,
    );
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: "Task updated successfully.",
      data: task,
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleTaskHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = parseInt(req.params.id as string, 10);
    const result = await toggleTaskService(req.user!.userId, id);
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message:
        result.xpGained > 0
          ? "Task completed (+25 XP) 🎉!"
          : "Task marked as pending.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteTaskHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = parseInt(req.params.id as string, 10);
    const result = await deleteTaskService(req.user!.userId, id);
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}
