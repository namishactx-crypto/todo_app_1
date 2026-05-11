'use strict';

const {
  validateTask,
  formatDate,
  filterTasks,
  sortTasks,
  createTaskPayload,
  isTaskComplete,
  getCompletedCount,
  getPendingCount,
  truncateText,
  generateTempId,
  getFilterLabel,
} = require('./app');

// ─── validateTask ────────────────────────────────────────────────────────────

describe('validateTask', () => {
  test('valid title returns { valid: true, error: null }', () => {
    const r = validateTask('Buy milk');
    expect(r.valid).toBe(true);
    expect(r.error).toBeNull();
  });

  test('empty string is invalid', () => {
    expect(validateTask('').valid).toBe(false);
  });

  test('whitespace-only string is invalid', () => {
    expect(validateTask('   ').valid).toBe(false);
  });

  test('null is invalid', () => {
    expect(validateTask(null).valid).toBe(false);
  });

  test('undefined is invalid', () => {
    expect(validateTask(undefined).valid).toBe(false);
  });

  test('number is invalid', () => {
    expect(validateTask(42).valid).toBe(false);
  });

  test('array is invalid', () => {
    expect(validateTask([]).valid).toBe(false);
  });

  test('object is invalid', () => {
    expect(validateTask({}).valid).toBe(false);
  });

  test('title of exactly 200 chars is valid', () => {
    expect(validateTask('a'.repeat(200)).valid).toBe(true);
  });

  test('title of 201 chars is invalid', () => {
    expect(validateTask('a'.repeat(201)).valid).toBe(false);
  });

  test('single character title is valid', () => {
    expect(validateTask('x').valid).toBe(true);
  });

  test('invalid inputs return a non-empty error string', () => {
    expect(validateTask('').error).toBeTruthy();
    expect(validateTask(null).error).toBeTruthy();
    expect(validateTask('a'.repeat(201)).error).toBeTruthy();
  });
});

// ─── formatDate ──────────────────────────────────────────────────────────────

describe('formatDate', () => {
  test('null returns empty string', () => {
    expect(formatDate(null)).toBe('');
  });

  test('undefined returns empty string', () => {
    expect(formatDate(undefined)).toBe('');
  });

  test('empty string returns empty string', () => {
    expect(formatDate('')).toBe('');
  });

  test('invalid date string returns empty string', () => {
    expect(formatDate('not-a-date')).toBe('');
  });

  test('valid ISO string returns readable date containing year', () => {
    const result = formatDate('2026-05-11T12:00:00Z');
    expect(result).toMatch(/2026/);
  });

  test('valid ISO string returns readable date containing "May"', () => {
    const result = formatDate('2026-05-11T12:00:00Z');
    expect(result).toMatch(/May/);
  });

  test('does not throw on garbage input', () => {
    expect(() => formatDate('garbage')).not.toThrow();
  });

  test('returns a non-empty string for a well-formed date', () => {
    expect(formatDate('2023-01-01').length).toBeGreaterThan(0);
  });
});

// ─── filterTasks ─────────────────────────────────────────────────────────────

describe('filterTasks', () => {
  const tasks = [
    { id: 1, title: 'A', completed: true },
    { id: 2, title: 'B', completed: false },
    { id: 3, title: 'C', completed: false },
  ];

  test('filter "all" returns all tasks', () => {
    expect(filterTasks(tasks, 'all').length).toBe(3);
  });

  test('filter "completed" returns only completed tasks', () => {
    const result = filterTasks(tasks, 'completed');
    expect(result.length).toBe(1);
    expect(result[0].id).toBe(1);
  });

  test('filter "pending" returns only pending tasks', () => {
    const result = filterTasks(tasks, 'pending');
    expect(result.length).toBe(2);
    result.forEach(t => expect(t.completed).toBe(false));
  });

  test('unknown filter returns all tasks', () => {
    expect(filterTasks(tasks, 'something-else').length).toBe(3);
  });

  test('null input returns empty array', () => {
    expect(filterTasks(null, 'all')).toEqual([]);
  });

  test('non-array input returns empty array', () => {
    expect(filterTasks('oops', 'all')).toEqual([]);
  });

  test('empty array returns empty array', () => {
    expect(filterTasks([], 'completed')).toEqual([]);
  });

  test('does not mutate original array', () => {
    const orig = tasks.slice();
    filterTasks(tasks, 'completed');
    expect(tasks).toEqual(orig);
  });

  test('all completed tasks are filtered correctly', () => {
    const allDone = [{ completed: true }, { completed: true }];
    expect(filterTasks(allDone, 'pending').length).toBe(0);
  });
});

// ─── sortTasks ───────────────────────────────────────────────────────────────

describe('sortTasks', () => {
  const tasks = [
    { id: 1, completed: true,  created_at: '2026-01-03T00:00:00Z' },
    { id: 2, completed: false, created_at: '2026-01-01T00:00:00Z' },
    { id: 3, completed: false, created_at: '2026-01-02T00:00:00Z' },
  ];

  test('pending tasks appear before completed tasks', () => {
    const sorted = sortTasks(tasks);
    expect(sorted[sorted.length - 1].completed).toBe(true);
    sorted.slice(0, -1).forEach(t => expect(t.completed).toBe(false));
  });

  test('among pending tasks, newer tasks appear first', () => {
    const sorted = sortTasks(tasks);
    const pendingIds = sorted.filter(t => !t.completed).map(t => t.id);
    expect(pendingIds[0]).toBe(3); // 2026-01-02 > 2026-01-01
  });

  test('does not mutate the original array', () => {
    const copy = tasks.slice();
    sortTasks(tasks);
    expect(tasks).toEqual(copy);
  });

  test('null input returns empty array', () => {
    expect(sortTasks(null)).toEqual([]);
  });

  test('undefined input returns empty array', () => {
    expect(sortTasks(undefined)).toEqual([]);
  });

  test('empty array returns empty array', () => {
    expect(sortTasks([])).toEqual([]);
  });

  test('tasks without created_at do not throw', () => {
    const tasksNoDate = [
      { id: 1, completed: false },
      { id: 2, completed: false },
    ];
    expect(() => sortTasks(tasksNoDate)).not.toThrow();
  });

  test('single-element array is returned as-is', () => {
    const single = [{ id: 1, completed: false, created_at: '2026-01-01T00:00:00Z' }];
    expect(sortTasks(single)).toHaveLength(1);
  });
});

// ─── createTaskPayload ───────────────────────────────────────────────────────

describe('createTaskPayload', () => {
  test('trims title whitespace', () => {
    expect(createTaskPayload('  Hello  ', '').title).toBe('Hello');
  });

  test('trims description whitespace', () => {
    expect(createTaskPayload('T', '  note  ').description).toBe('note');
  });

  test('empty description becomes null', () => {
    expect(createTaskPayload('T', '').description).toBeNull();
  });

  test('whitespace-only description becomes null', () => {
    expect(createTaskPayload('T', '   ').description).toBeNull();
  });

  test('completed is always false', () => {
    expect(createTaskPayload('T', 'D').completed).toBe(false);
  });

  test('handles null description gracefully', () => {
    expect(createTaskPayload('T', null).description).toBeNull();
  });

  test('handles undefined description gracefully', () => {
    expect(createTaskPayload('T', undefined).description).toBeNull();
  });

  test('handles null title gracefully (returns empty title)', () => {
    expect(createTaskPayload(null, 'desc').title).toBe('');
  });

  test('returned object has the expected keys', () => {
    const payload = createTaskPayload('My Task', 'My Description');
    expect(payload).toHaveProperty('title');
    expect(payload).toHaveProperty('description');
    expect(payload).toHaveProperty('completed');
  });
});

// ─── isTaskComplete ──────────────────────────────────────────────────────────

describe('isTaskComplete', () => {
  test('returns true when completed is true', () => {
    expect(isTaskComplete({ completed: true })).toBe(true);
  });

  test('returns false when completed is false', () => {
    expect(isTaskComplete({ completed: false })).toBe(false);
  });

  test('returns false for null', () => {
    expect(isTaskComplete(null)).toBe(false);
  });

  test('returns false for undefined', () => {
    expect(isTaskComplete(undefined)).toBe(false);
  });

  test('returns false when completed field is absent', () => {
    expect(isTaskComplete({ title: 'No status field' })).toBe(false);
  });

  test('returns false for an empty object', () => {
    expect(isTaskComplete({})).toBe(false);
  });
});

// ─── getCompletedCount ───────────────────────────────────────────────────────

describe('getCompletedCount', () => {
  test('counts completed tasks correctly', () => {
    const tasks = [{ completed: true }, { completed: false }, { completed: true }];
    expect(getCompletedCount(tasks)).toBe(2);
  });

  test('returns 0 for empty array', () => {
    expect(getCompletedCount([])).toBe(0);
  });

  test('returns 0 for null', () => {
    expect(getCompletedCount(null)).toBe(0);
  });

  test('returns 0 for undefined', () => {
    expect(getCompletedCount(undefined)).toBe(0);
  });

  test('returns 0 when no tasks are completed', () => {
    expect(getCompletedCount([{ completed: false }, { completed: false }])).toBe(0);
  });

  test('returns total when all tasks are completed', () => {
    const all = [{ completed: true }, { completed: true }, { completed: true }];
    expect(getCompletedCount(all)).toBe(3);
  });
});

// ─── getPendingCount ─────────────────────────────────────────────────────────

describe('getPendingCount', () => {
  test('counts pending tasks correctly', () => {
    const tasks = [{ completed: true }, { completed: false }, { completed: false }];
    expect(getPendingCount(tasks)).toBe(2);
  });

  test('returns 0 for empty array', () => {
    expect(getPendingCount([])).toBe(0);
  });

  test('returns 0 for null', () => {
    expect(getPendingCount(null)).toBe(0);
  });

  test('returns 0 for undefined', () => {
    expect(getPendingCount(undefined)).toBe(0);
  });

  test('returns 0 when all tasks are completed', () => {
    expect(getPendingCount([{ completed: true }, { completed: true }])).toBe(0);
  });

  test('getCompletedCount + getPendingCount equals total', () => {
    const tasks = [
      { completed: true },
      { completed: false },
      { completed: true },
      { completed: false },
    ];
    expect(getCompletedCount(tasks) + getPendingCount(tasks)).toBe(tasks.length);
  });
});

// ─── truncateText ────────────────────────────────────────────────────────────

describe('truncateText', () => {
  test('truncates long text and appends "..."', () => {
    expect(truncateText('Hello World', 5)).toBe('Hello...');
  });

  test('returns text unchanged when within limit', () => {
    expect(truncateText('Hi', 10)).toBe('Hi');
  });

  test('returns text unchanged when exactly at limit', () => {
    expect(truncateText('Hello', 5)).toBe('Hello');
  });

  test('returns empty string for null', () => {
    expect(truncateText(null, 10)).toBe('');
  });

  test('returns empty string for undefined', () => {
    expect(truncateText(undefined, 10)).toBe('');
  });

  test('returns empty string for non-string text', () => {
    expect(truncateText(123, 10)).toBe('');
  });

  test('returns empty string when maxLength is 0', () => {
    expect(truncateText('hello', 0)).toBe('');
  });

  test('returns empty string when maxLength is negative', () => {
    expect(truncateText('hello', -1)).toBe('');
  });

  test('returns empty string when maxLength is a non-number', () => {
    expect(truncateText('hello', 'abc')).toBe('');
    expect(truncateText('hello', null)).toBe('');
  });

  test('truncates to exactly maxLength characters before the ellipsis', () => {
    const result = truncateText('abcdefgh', 4);
    expect(result).toBe('abcd...');
  });
});

// ─── generateTempId ──────────────────────────────────────────────────────────

describe('generateTempId', () => {
  test('returns a string', () => {
    expect(typeof generateTempId()).toBe('string');
  });

  test('starts with "temp_"', () => {
    expect(generateTempId()).toMatch(/^temp_/);
  });

  test('generates unique IDs across many calls', () => {
    const ids = new Set(Array.from({ length: 200 }, generateTempId));
    expect(ids.size).toBe(200);
  });

  test('has a non-trivial length (more than 5 characters)', () => {
    expect(generateTempId().length).toBeGreaterThan(5);
  });
});

// ─── getFilterLabel ──────────────────────────────────────────────────────────

describe('getFilterLabel', () => {
  test('"all" filter label includes total count', () => {
    expect(getFilterLabel('all', 10, 3, 7)).toBe('All (10)');
  });

  test('"completed" filter label includes completed count', () => {
    expect(getFilterLabel('completed', 10, 3, 7)).toBe('Completed (3)');
  });

  test('"pending" filter label includes pending count', () => {
    expect(getFilterLabel('pending', 10, 3, 7)).toBe('Pending (7)');
  });

  test('unknown filter returns the filter string itself', () => {
    expect(getFilterLabel('custom', 5, 2, 3)).toBe('custom');
  });

  test('handles zero counts without throwing', () => {
    expect(getFilterLabel('all', 0, 0, 0)).toBe('All (0)');
    expect(getFilterLabel('completed', 0, 0, 0)).toBe('Completed (0)');
    expect(getFilterLabel('pending', 0, 0, 0)).toBe('Pending (0)');
  });
});
