import { HttpStatus, type HttpStatusCode } from './httpStatus.js';

export class AppError extends Error {
  public readonly statusCode: HttpStatusCode;
  public readonly isOperational: boolean;
  public readonly errors?: unknown[];
  /** Machine-readable reason the frontend can act on (e.g. "UPGRADE_REQUIRED"). */
  public code?: string;

  constructor(
    message: string,
    statusCode: HttpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR,
    isOperational = true,
    errors?: unknown[]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.errors = errors;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad Request', errors?: unknown[]) {
    super(message, HttpStatus.BAD_REQUEST, true, errors);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized access. Please login.') {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden. Insufficient permissions or tier required.') {
    super(message, HttpStatus.FORBIDDEN);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Requested resource not found.') {
    super(message, HttpStatus.NOT_FOUND);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict.') {
    super(message, HttpStatus.CONFLICT);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', errors?: unknown[]) {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY, true, errors);
  }
}

export class InternalServerError extends AppError {
  constructor(message = 'An unexpected internal server error occurred.') {
    super(message, HttpStatus.INTERNAL_SERVER_ERROR, false);
  }
}

/** A Free-plan limit was hit. The frontend opens the upgrade dialog on this code. */
export class UpgradeRequiredError extends AppError {
  constructor(message: string) {
    super(message, HttpStatus.FORBIDDEN);
    this.code = 'UPGRADE_REQUIRED';
  }
}

/** Out of AI credits for this period. */
export class OutOfCreditsError extends AppError {
  constructor(message: string, isFree: boolean) {
    super(message, HttpStatus.PAYMENT_REQUIRED);
    this.code = isFree ? 'UPGRADE_REQUIRED' : 'OUT_OF_CREDITS';
  }
}

/** The AI provider is down, slow or switched off. */
export class AiUnavailableError extends AppError {
  constructor(message = 'AI is busy right now. Please try again in a minute.') {
    super(message, HttpStatus.SERVICE_UNAVAILABLE);
    this.code = 'AI_UNAVAILABLE';
  }
}
