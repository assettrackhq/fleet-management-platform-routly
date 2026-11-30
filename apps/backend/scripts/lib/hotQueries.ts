import { FLEET_HOT_QUERIES } from './hotQueriesFleet.js';
import { HISTORY_HOT_QUERIES } from './hotQueriesHistory.js';
import type { HotQuery } from './hotQueryTypes.js';

export type { HotContext, HotQuery } from './hotQueryTypes.js';

export const HOT_QUERIES: HotQuery[] = [...FLEET_HOT_QUERIES, ...HISTORY_HOT_QUERIES];
