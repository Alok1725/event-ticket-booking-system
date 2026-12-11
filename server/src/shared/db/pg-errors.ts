// SQLSTATE codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
const UNIQUE_VIOLATION = '23505';
const RESTRICT_VIOLATION = '23001';

/** True when `error` is PostgreSQL rejecting a duplicate on the named unique constraint. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return isViolation(error, UNIQUE_VIOLATION, constraint);
}

/** True when PostgreSQL refused a delete because the named ON DELETE RESTRICT key still points at the row. */
export function isRestrictViolation(error: unknown, constraint: string): boolean {
  return isViolation(error, RESTRICT_VIOLATION, constraint);
}

function isViolation(error: unknown, sqlstate: string, constraint: string): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    error.code === sqlstate &&
    'constraint' in error &&
    error.constraint === constraint
  );
}
