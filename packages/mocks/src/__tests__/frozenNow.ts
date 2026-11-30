import { vi } from 'vitest';

/**
 * Import first. The demo datasets are built on first use and read "now" when
 * they are, so under load a track is built seconds after the live positions it
 * is compared with and a moving vehicle has moved. One frozen instant makes
 * every dataset agree whenever it is built.
 */
vi.useFakeTimers({ toFake: ['Date'] });
vi.setSystemTime(new Date());
