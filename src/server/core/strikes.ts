import { redis } from '@devvit/web/server';

type StrikeRecord = {
  count: number;
  updatedAt: number;
};

const strikeKey = (username: string) =>
  `affiliate-shield:strikes:${username.toLowerCase()}`;

const readRecord = async (username: string): Promise<StrikeRecord> => {
  const raw = await redis.get(strikeKey(username));
  if (!raw) {
    return { count: 0, updatedAt: Date.now() };
  }

  try {
    const parsed = JSON.parse(raw) as StrikeRecord;
    if (
      typeof parsed.count === 'number' &&
      typeof parsed.updatedAt === 'number'
    ) {
      return parsed;
    }
  } catch {
    const legacyCount = Number.parseInt(raw, 10);
    return {
      count: Number.isFinite(legacyCount) ? legacyCount : 0,
      updatedAt: Date.now(),
    };
  }

  return { count: 0, updatedAt: Date.now() };
};

const writeRecord = async (
  username: string,
  record: StrikeRecord
): Promise<void> => {
  await redis.set(strikeKey(username), JSON.stringify(record));
};

const applyDecay = (
  record: StrikeRecord,
  strikeDecayDays: number
): StrikeRecord => {
  if (strikeDecayDays <= 0) {
    return record;
  }

  const ageDays = (Date.now() - record.updatedAt) / 86_400_000;
  if (ageDays >= strikeDecayDays) {
    return { count: 0, updatedAt: Date.now() };
  }

  return record;
};

export const incrementStrike = async (
  username: string,
  strikeDecayDays: number
): Promise<number> => {
  const current = applyDecay(await readRecord(username), strikeDecayDays);
  const next = { count: current.count + 1, updatedAt: Date.now() };
  await writeRecord(username, next);
  return next.count;
};

export const getStrikeCount = async (
  username: string,
  strikeDecayDays: number
): Promise<number> => {
  const current = applyDecay(await readRecord(username), strikeDecayDays);
  return current.count;
};

export const clearStrikes = async (username: string): Promise<void> => {
  await redis.del(strikeKey(username));
};
