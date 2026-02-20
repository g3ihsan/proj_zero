import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Custom decorator to attach allowed role numbers to a route handler.
 *
 * Usage:
 *   @Roles(2, 3)   // 2 = Company Admin, 3 = Manager
 *
 * Pair with RolesGuard to enforce.
 */
export const Roles = (...roles: number[]) => SetMetadata(ROLES_KEY, roles);