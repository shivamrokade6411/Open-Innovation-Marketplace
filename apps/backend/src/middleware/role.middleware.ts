/*
 * Purpose: Role-based authorization guards.
 */

import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@oim/shared';
import { forbidden, unauthorized } from './errorHandler.middleware';

export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(unauthorized('Authentication required'));
    }

    if (!roles.includes(req.user.role)) {
      return next(forbidden(`Access denied for role ${req.user.role}`));
    }

    return next();
  };
}

export const adminOnly = authorize('admin');
export const companyOnly = authorize('company');
export const innovatorOnly = authorize('innovator');
export const companyOrAdmin = authorize('company', 'admin');
