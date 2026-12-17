import { describe, it, expect } from 'vitest';
import { Graph } from '../src/core/graph.js';

const g = new Graph({
  nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
  edges: [
    { id: 'ab', from: 'a', to: 'b', length: 1, requires: [] },
    { id: 'bd', from: 'b', to: 'd', length: 1, requires: ['t1'] },
    { id: 'ac', from: 'a', to: 'c', length: 3, requires: [] },
    { id: 'cd', from: 'c', to: 'd', length: 3, requires: [] },
  ],
});

describe('Graph', () => {
  it('prefers an open detour over a locked short route', () => {
    expect(g.findPath('a', 'd')).toEqual(['a', 'c', 'd']);
  });
  it('takes the short route once its task is solved', () => {
    expect(g.findPath('a', 'd', { solved: new Set(['t1']) })).toEqual(['a', 'b', 'd']);
  });
  it('walks up to the first locked edge', () => {
    const { walk, blockedBy } = g.walkable(['a', 'b', 'd'], new Set());
    expect(walk).toEqual(['a', 'b']);
    expect(blockedBy.id).toBe('bd');
  });
  it('can avoid a task entirely', () => {
    expect(g.findPath('b', 'd', { avoidTask: 't1' })).toEqual(['b', 'a', 'c', 'd']);
  });
  it('edges work in both directions', () => {
    expect(g.findPath('d', 'a', { solved: new Set(['t1']) })).toEqual(['d', 'b', 'a']);
  });
});
