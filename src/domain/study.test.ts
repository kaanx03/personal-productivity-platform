import { describe, expect, it } from 'vitest';
import { cleanName, nextStatus, subjectRatio, subjectsOf, topicsOn } from './study';
import type { Topic } from './types';

const topic = (id: string, subject: string, status: Topic['status'], minutes = 0): Topic => ({
  id,
  subject,
  name: id,
  status,
  minutes,
  created: '2025-09-01',
});

describe('study', () => {
  it('cycles a topic through its three states', () => {
    expect(nextStatus('todo')).toBe('doing');
    expect(nextStatus('doing')).toBe('done');
    expect(nextStatus('done')).toBe('todo');
  });

  it('cleans a name', () => {
    expect(cleanName('  Java   generics ')).toBe('Java generics');
  });

  it('groups topics by subject, ignoring case, in first-seen order', () => {
    const subjects = subjectsOf([
      topic('a', 'Java', 'done', 50),
      topic('b', 'SQL', 'todo'),
      topic('c', 'java ', 'doing', 25),
    ]);
    expect(subjects.map((s) => s.name)).toEqual(['Java', 'SQL']);
    expect(subjects[0].topics.map((t) => t.id)).toEqual(['a', 'c']);
    expect(subjects[0].done).toBe(1);
    expect(subjects[0].minutes).toBe(75);
    expect(subjectRatio(subjects[0])).toBe(0.5);
    expect(subjectRatio(subjects[1])).toBe(0);
  });

  it('files a topic with no subject under General', () => {
    expect(subjectsOf([topic('a', '  ', 'todo')])[0].name).toBe('General');
  });
});

describe('topicsOn', () => {
  const on = (t: Topic, doneOn?: string): Topic => ({ ...t, doneOn });
  const list = [
    topic('open', 'Java', 'todo'),
    topic('going', 'Java', 'doing'),
    on(topic('today', 'Java', 'done'), '2026-09-28'),
    on(topic('yesterday', 'Java', 'done'), '2026-09-27'),
    topic('old', 'Java', 'done'),
  ];

  it('keeps what is open and what was finished today', () => {
    expect(topicsOn(list, '2026-09-28').map((t) => t.id)).toEqual(['open', 'going', 'today']);
  });

  it('clears finished topics at midnight and carries the rest over', () => {
    expect(topicsOn(list, '2026-09-29').map((t) => t.id)).toEqual(['open', 'going']);
  });
});
