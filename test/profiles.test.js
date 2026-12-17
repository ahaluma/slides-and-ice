import { describe, it, expect } from 'vitest';
import { newProfile, validateProfile, initialLearner, friendOf } from '../src/core/profiles.js';
import { addSeconds, secondsToday, isTimeUp, lastDays, today } from '../src/core/playtime.js';
import skills from '../src/data/skills.json';

describe('profiles', () => {
  it('a new profile is invalid until it has a name', () => {
    const p = newProfile('a');
    expect(validateProfile(p)).toContain('parent.error.name');
    p.name = 'Mia';
    expect(validateProfile(p)).toEqual(['parent.error.friendName']);
    p.friend.name = 'Grunosaurus';
    expect(validateProfile(p)).toEqual([]);
  });

  it('the parents choose the friend: an animal, the dino too, and its name', () => {
    const p = { ...newProfile('a'), name: 'Mia', friend: { animal: 'dino', name: 'Grunosaurus' } };
    expect(validateProfile(p)).toEqual([]);
    expect(validateProfile({ ...p, friend: { animal: 'dragon', name: 'Grunosaurus' } })).toEqual(['parent.error.friendAnimal']);
    expect(validateProfile({ ...p, friend: { animal: 'dino', name: '  ' } })).toEqual(['parent.error.friendName']);
    expect(validateProfile({ ...p, friend: undefined })).toEqual(['parent.error.friendAnimal', 'parent.error.friendName']);
  });

  it('a guest or a profile without a friend walks with a sheep', () => {
    expect(friendOf(null)).toEqual({ animal: 'sheep', name: '' });
    expect(friendOf({ friend: { animal: 'dino', name: ' Grunosaurus ' } })).toEqual({ animal: 'dino', name: 'Grunosaurus' });
  });

  it('rejects values out of range', () => {
    const p = { ...newProfile('a'), name: 'Mia', friend: { animal: 'sheep', name: 'Lolo' }, age: 12, dailyMinutes: 1, gender: 'x' };
    expect(validateProfile(p)).toEqual(['parent.error.age', 'parent.error.minutes', 'parent.error.gender']);
    // The game is for children of 4 to 6.
    for (const age of [3, 7]) expect(validateProfile({ ...p, age, dailyMinutes: 20, gender: 'none' })).toEqual(['parent.error.age']);
    for (const age of [4, 5, 6]) expect(validateProfile({ ...p, age, dailyMinutes: 20, gender: 'none' })).toEqual([]);
  });

  it('a new child starts at level 1 everywhere: what it can do is measured in play', () => {
    for (const st of Object.values(initialLearner(skills).skills)) expect(st.level).toBe(1);
  });
});

describe('play time', () => {
  const day = (d, h = 10) => new Date(2026, 11, d, h);

  it('adds up seconds per local day', () => {
    let r = addSeconds(undefined, 60, day(1));
    r = addSeconds(r, 90, day(1, 18));
    r = addSeconds(r, 30, day(2));
    expect(secondsToday(r, day(1))).toBe(150);
    expect(secondsToday(r, day(2))).toBe(30);
    expect(today(day(1))).toBe('2026-12-01');
  });

  it('time is up when the daily minutes are used', () => {
    const r = addSeconds(undefined, 10 * 60 - 1, day(3));
    expect(isTimeUp(r, 10, day(3))).toBe(false);
    expect(isTimeUp(addSeconds(r, 1, day(3)), 10, day(3))).toBe(true);
    expect(isTimeUp(r, 10, day(4))).toBe(false);
  });

  it('keeps only the last 30 days', () => {
    let r;
    for (let d = 1; d <= 40; d++) r = addSeconds(r, 60, new Date(2026, 0, d));
    expect(Object.keys(r.days)).toHaveLength(30);
    expect(r.days['2026-01-01']).toBeUndefined();
  });

  it('lists the last 7 days oldest first', () => {
    const r = addSeconds(undefined, 120, day(10));
    const week = lastDays(r, 7, day(10));
    expect(week).toHaveLength(7);
    expect(week[6]).toEqual({ day: '2026-12-10', minutes: 2 });
    expect(week[0].day).toBe('2026-12-04');
  });
});
