/**
 * Daily play time per child: { days: { 'YYYY-MM-DD': seconds }, extra?: { day, rounds } }.
 * Days are local dates. Only the last 30 days are kept. `extra` holds the rounds a parent has
 * allowed today after the daily minutes ran out ("play once more"); it only counts on its day.
 */
export function today(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addSeconds(record, seconds, now = new Date()) {
  const days = { ...(record?.days ?? {}) };
  const key = today(now);
  days[key] = (days[key] ?? 0) + seconds;
  const keys = Object.keys(days).sort();
  while (keys.length > 30) delete days[keys.shift()];
  return record?.extra ? { days, extra: record.extra } : { days };
}

/** Rounds a parent has allowed today beyond the daily minutes. */
export function extraRoundsToday(record, now = new Date()) {
  return record?.extra?.day === today(now) ? record.extra.rounds : 0;
}

/** A parent allows one more round today. */
export function allowExtraRound(record, now = new Date()) {
  return { days: { ...(record?.days ?? {}) }, extra: { day: today(now), rounds: extraRoundsToday(record, now) + 1 } };
}

/**
 * A round starts. If the daily minutes are used up, it takes one of the rounds a parent
 * allowed, so the round may be played to its end and Piko gets sleepy after it.
 */
export function startRound(record, dailyMinutes, now = new Date()) {
  const left = extraRoundsToday(record, now);
  if (left <= 0 || secondsToday(record, now) < dailyMinutes * 60) return record;
  return { days: { ...(record?.days ?? {}) }, extra: { day: today(now), rounds: left - 1 } };
}

export function secondsToday(record, now = new Date()) {
  return record?.days?.[today(now)] ?? 0;
}

/** Time is up when the daily minutes are used and no round a parent allowed is left. */
export function isTimeUp(record, dailyMinutes, now = new Date()) {
  return secondsToday(record, now) >= dailyMinutes * 60 && extraRoundsToday(record, now) <= 0;
}

/** Minutes per day for the last `n` days, oldest first: [{ day, minutes }]. */
export function lastDays(record, n = 7, now = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = today(d);
    out.push({ day: key, minutes: Math.round((record?.days?.[key] ?? 0) / 60) });
  }
  return out;
}
