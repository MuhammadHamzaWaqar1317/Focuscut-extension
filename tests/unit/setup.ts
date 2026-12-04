import { beforeEach } from 'vitest';
import { createChromeMock } from './chromeMock';

beforeEach(() => {
  (globalThis as unknown as { chrome: unknown }).chrome = createChromeMock();
});
