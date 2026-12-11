/**
 * Integration tests wipe tables, so they must never point at a real database.
 * Refusing any database whose name does not end in "_test" makes a wrong
 * TEST_DATABASE_URL fail loudly instead of deleting development data.
 */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL is not set. Copy server/.env.example to server/.env.');
  }
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(`Refusing to run tests against "${databaseName}": its name must end in _test.`);
  }
  return url;
}
