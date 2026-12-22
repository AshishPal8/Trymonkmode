import { DEFAULT_ACCENT } from "../billing/accents.js";
import { isPaidTier } from "../billing/billing.plans.js";
import { UpgradeRequiredError } from "../../utils/errors.js";
import { Request, Response, NextFunction } from "express";
import {
  getProfileService,
  updateProfileService,
  getAllUsersService,
  updateUserRoleTierService,
} from "./user.service.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { HttpStatus } from "../../utils/httpStatus.js";

export async function getProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = await getProfileService(req.user!.userId);
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: "User profile retrieved.",
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // Colour themes other than the default are part of Monk Pro.
    if (req.body.accent && req.body.accent !== DEFAULT_ACCENT && !isPaidTier(req.user!.planTier)) {
      throw new UpgradeRequiredError("Colour themes are part of Monk Pro.");
    }
    if (!isPaidTier(req.user!.planTier)) {
      if (req.body.avatarFrame && req.body.avatarFrame !== "none") throw new UpgradeRequiredError("Avatar frames are part of Monk Pro.");
      if (req.body.weeklyFocusGoalMinutes) throw new UpgradeRequiredError("Weekly focus goals are part of Monk Pro.");
      // Free keeps the classic breaks: 5 min short, 15 min long, every 4 sessions.
      const b = req.body;
      if ((b.shortBreakDuration && b.shortBreakDuration !== 5) || (b.longBreakDuration && b.longBreakDuration !== 15) || (b.longBreakEvery && b.longBreakEvery !== 4)) {
        throw new UpgradeRequiredError("Custom break lengths are part of Monk Pro.");
      }
    }
    const user = await updateProfileService(req.user!.userId, req.body);
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: "Profile updated successfully.",
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAllUsersHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const allUsers = await getAllUsersService();
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: "All registered users retrieved (Superadmin).",
      data: allUsers,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateUserRoleTierHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const targetUserId = parseInt(req.params.id as string, 10);
    const updated = await updateUserRoleTierService(targetUserId, req.body);
    if (!updated) {
      return sendResponse({
        res,
        statusCode: HttpStatus.NOT_FOUND,
        message: "User profile not found after update.",
      });
    }
    return sendResponse({
      res,
      statusCode: HttpStatus.OK,
      message: `User ${updated.email} updated to Role: ${updated.role}, Tier: ${updated.planTier}.`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}
