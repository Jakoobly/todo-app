import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('uses safe defaults', () => {
    expect(loadConfig({})).toEqual({
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: 3000,
      DATABASE_PATH: './data/todo.db',
      PUSH_PROBE: false,
    });
  });

  it('requires all push keys once the probe is on, and accepts empty lines otherwise', () => {
    expect(() => loadConfig({ PUSH_PROBE: 'true', VAPID_SUBJECT: '' })).toThrow(
      'VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY',
    );
    expect(() => loadConfig({ VAPID_SUBJECT: '', VAPID_PUBLIC_KEY: '' })).not.toThrow();
  });

  it('names the invalid variable without printing its value', () => {
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow('Invalid environment variables: PORT');
    expect(() => loadConfig({ PORT: 'not-a-port' })).not.toThrow('not-a-port');
  });
});
