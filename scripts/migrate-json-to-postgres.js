'use strict';

const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const postgresStore = require('../database/postgres-store');

const REQUIRED_COLLECTIONS = ['users', 'dimensions', 'groups', 'indicators', 'markdownDocs'];

function readLegacyState(filePath) {
  if (!fs.existsSync(filePath)) throw new Error('Legacy JSON database file was not found.');
  const source = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error('Legacy JSON database must contain one object.');
  }
  for (const key of REQUIRED_COLLECTIONS) {
    if (!Array.isArray(source[key])) throw new Error('Legacy JSON database has an invalid collection: ' + key);
  }
  if (!source.users.some((user) => user && user.role === 'admin' && user.active !== false)) {
    throw new Error('Migration stopped because the source has no active Admin account.');
  }
  return source;
}

function summarize(source) {
  return {
    users: source.users.length,
    admins: source.users.filter((user) => user.role === 'admin').length,
    editors: source.users.filter((user) => user.role === 'editor').length,
    dimensions: source.dimensions.length,
    groups: source.groups.length,
    indicators: source.indicators.length,
    markdownDocs: source.markdownDocs.length,
    notifications: Array.isArray(source.notifications) ? source.notifications.length : 0,
    auditLogs: Array.isArray(source.auditLogs) ? source.auditLogs.length : 0
  };
}

async function main() {
  const confirm = process.argv.includes('--confirm');
  const verifyOnly = process.argv.includes('--verify');
  const dryRun = process.argv.includes('--dry-run') || (!confirm && !verifyOnly);
  if ((confirm && verifyOnly) || (confirm && process.argv.includes('--dry-run')) ||
      (verifyOnly && process.argv.includes('--dry-run'))) {
    throw new Error('Choose only one mode: --dry-run, --confirm, or --verify.');
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. No connection string is printed or stored by this script.');

  const legacyPath = path.resolve(process.env.PMQA_LEGACY_DB_PATH || path.join(__dirname, '..', 'data', 'db.json'));
  const source = readLegacyState(legacyPath);
  const counts = summarize(source);

  await postgresStore.initialize(process.env.DATABASE_URL);
  const existing = await postgresStore.getState();

  console.log('Source JSON:', legacyPath);
  console.log('Records prepared for migration:', JSON.stringify(counts));

  if (verifyOnly) {
    if (!existing) throw new Error('PostgreSQL has no application state to verify.');
    if (!isDeepStrictEqual(existing.payload, source)) {
      throw new Error('PostgreSQL state does not match the source JSON. No data was changed.');
    }
    console.log('VERIFY COMPLETE: PostgreSQL state matches the source JSON exactly.');
    console.log('Verified state version:', existing.version);
    console.log('The source JSON file was not modified or deleted.');
    return;
  }

  if (existing) throw new Error('PostgreSQL already contains application state. Import was refused; existing data was not changed.');
  console.log('PostgreSQL application state: empty');

  if (dryRun) {
    console.log('DRY RUN: no application records were imported or changed. Database tables may have been initialized.');
    console.log('To perform the one-time import, run: npm run db:migrate-json -- --confirm');
    return;
  }

  const inserted = await postgresStore.createInitialState(source);
  if (!isDeepStrictEqual(inserted.payload, source)) {
    throw new Error('Post-import comparison failed. The original JSON file was preserved; inspect PostgreSQL before retrying.');
  }
  const verified = await postgresStore.getState();
  if (!verified || verified.version !== inserted.version || !isDeepStrictEqual(verified.payload, source)) {
    throw new Error('Post-import read-back verification failed. The original JSON file was preserved; do not retry blindly.');
  }

  console.log('IMPORT COMPLETE: PostgreSQL state was created and read back successfully.');
  console.log('Verified state version:', verified.version);
  console.log('Verified record counts:', JSON.stringify(summarize(verified.payload)));
  console.log('The source JSON file was not modified or deleted.');
}

function safeErrorMessage(error) {
  let message = String(error && error.message ? error.message : 'Unknown migration error');
  if (process.env.DATABASE_URL) message = message.split(process.env.DATABASE_URL).join('[REDACTED]');
  return message;
}

main()
  .catch((error) => {
    console.error('Migration stopped:', safeErrorMessage(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await postgresStore.close().catch(() => {});
  });
