import { UserRole } from '../users/user.entity';

/** Claims carried by the JWT and attached to `request.user` by the JwtAuthGuard. */
export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
}

export interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
}
