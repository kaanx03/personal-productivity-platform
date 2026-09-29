import type { Topic, TopicStatus } from './types';

/**
 * Subjects and the topics under them — what is being studied, and how far along.
 *
 * A subject is just the text on its topics ("Java"); there is no separate list to keep in
 * step. Its completion is progress toward a goal (every topic done), so it takes the ramp.
 */

const TOPIC_STATUS: readonly TopicStatus[] = ['todo', 'doing', 'done'];

/** Pressing the status moves it on: to study → studying → done → to study. */
export const nextStatus = (s: TopicStatus): TopicStatus =>
  TOPIC_STATUS[(TOPIC_STATUS.indexOf(s) + 1) % TOPIC_STATUS.length];

/**
 * The topic focus time goes to: the one being studied.
 *
 * An older record could point at a topic that is not marked Studying — there was a Focus
 * switch of its own beside the status — and with that switch gone nothing could turn it
 * off, so such a pointer is dropped. A record with exactly one topic Studying and none
 * pointed at credits that one, which is what the page now says it does.
 */
export function studiedTopic(topics: readonly Topic[], stored: unknown): string | null {
  const doing = topics.filter((t) => t.status === 'doing');
  if (typeof stored === 'string' && doing.some((t) => t.id === stored)) return stored;
  return doing.length === 1 ? doing[0].id : null;
}

/** Trimmed and with runs of spaces collapsed, so "java " and "Java" meet as one subject. */
export const cleanName = (s: string): string => s.trim().replace(/\s+/g, ' ');

/**
 * The topics on the list on a day. The list starts each day with what is still open: a
 * topic finished today stays until midnight, then drops off. Unfinished ones carry over.
 * Nothing is deleted — the minutes a finished topic collected are already in the day's
 * focus time, which the week keeps.
 */
export const topicsOn = (topics: readonly Topic[], dateKey: string): Topic[] =>
  topics.filter((t) => t.status !== 'done' || t.doneOn === dateKey);

export type Subject = {
  name: string;
  topics: Topic[];
  done: number;
  minutes: number;
};

/**
 * Topics grouped by subject, subjects in the order they first appeared. Matching ignores
 * case; the name shown is the first spelling used.
 */
export function subjectsOf(topics: Topic[]): Subject[] {
  const out: Subject[] = [];
  for (const t of topics) {
    const name = cleanName(t.subject) || 'General';
    let s = out.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!s) {
      s = { name, topics: [], done: 0, minutes: 0 };
      out.push(s);
    }
    s.topics.push(t);
    if (t.status === 'done') s.done += 1;
    s.minutes += t.minutes;
  }
  return out;
}

export const subjectRatio = (s: Subject): number =>
  s.topics.length ? s.done / s.topics.length : 0;
