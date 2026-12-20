import base from './playwright.config';

// The whole journey against the local database and its mail catcher. First: npm run db:start && npm run build:local
export default { ...base, testDir: 'tests/live', projects: base.projects?.slice(0, 1) };
