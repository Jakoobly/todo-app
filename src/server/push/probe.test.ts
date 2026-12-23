import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPushProbe } from './probe.ts';

const subscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/example',
  keys: { p256dh: 'BExampleKey', auth: 'ExampleAuth' },
};

function setup() {
  const sendPush = vi.fn().mockResolvedValue(undefined);
  const app = createPushProbe({ publicKey: 'public', sendPush, logError: vi.fn() });
  const post = (body: unknown) =>
    app.request('/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  return { app, sendPush, post };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('push probe', () => {
  it('sends at once or after a minute', async () => {
    const { sendPush, post } = setup();
    expect((await post({ subscription, delaySeconds: 0 })).status).toBe(202);
    expect(sendPush).toHaveBeenCalledTimes(1);

    expect((await post({ subscription, delaySeconds: 60 })).status).toBe(202);
    expect(sendPush).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sendPush).toHaveBeenCalledTimes(2);
  });

  it.each([
    'http://fcm.googleapis.com/x',
    'https://localhost/x',
    'https://192.168.0.1/x',
    'https://fcm.googleapis.com.example.org/x',
    'https://fcm.googleapis.com:8443/x',
    'https://user@fcm.googleapis.com/x',
  ])('never calls %s', async (endpoint) => {
    const { sendPush, post } = setup();
    const response = await post({ subscription: { ...subscription, endpoint }, delaySeconds: 0 });
    expect(response.status).toBe(400);
    expect(sendPush).not.toHaveBeenCalled();
  });

  it('stops after ten messages per minute', async () => {
    const { sendPush, post } = setup();
    const statuses: number[] = [];
    for (let index = 0; index < 11; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- the order matters here
      statuses.push((await post({ subscription, delaySeconds: 0 })).status);
    }
    expect(statuses.at(-1)).toBe(429);
    expect(sendPush).toHaveBeenCalledTimes(10);
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await post({ subscription, delaySeconds: 0 })).status).toBe(202);
  });
});
