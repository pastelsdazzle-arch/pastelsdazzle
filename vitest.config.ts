import { config as loadEnv } from 'dotenv';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

loadEnv({ path: '.env.local' });

// Tests run against the project's Neon database, but inside a throw-away schema
// (created in globalSetup, dropped afterwards) so real data is never touched.
const schema = `test_${randomBytes(4).toString('hex')}`;
process.env.TEST_SCHEMA = schema;

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      'server-only': path.resolve(__dirname, 'tests/stubs/server-only.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
    env: {
      // direct (non-pooled) connection so per-connection search_path works
      DATABASE_URL: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? '',
      DB_SEARCH_PATH: schema,
      AUTH_SECRET: 'test-secret-test-secret-test-secret-123456',
      CLOUDINARY_CLOUD_NAME: 'testcloud',
      CLOUDINARY_API_KEY: '123',
      CLOUDINARY_API_SECRET: 'cloud-secret',
      RAZORPAY_KEY_ID: 'rzp_test_key',
      RAZORPAY_KEY_SECRET: 'rzp_test_secret',
      RAZORPAY_WEBHOOK_SECRET: 'whsec_test',
      BREVO_API_KEY: '',
      CRON_SECRET: 'cron-test-secret',
      NEXT_PUBLIC_UI_PREVIEW: 'false',
    },
  },
});
