export type Role = 'user' | 'admin';

/** A user as the rest of the app sees it: never carries the password hash. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
