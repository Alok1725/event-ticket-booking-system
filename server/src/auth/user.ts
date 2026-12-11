export type Role = 'user' | 'admin';

/** A user as the rest of the app sees it: never carries the password hash. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** Only for checking a login: the hash must not travel further than the service. */
export interface UserWithPasswordHash extends User {
  passwordHash: string;
}

/** Who is making a request, as proven by their token. */
export interface AuthenticatedUser {
  id: string;
  role: Role;
}
