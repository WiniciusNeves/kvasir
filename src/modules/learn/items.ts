import { describeCommitStyle } from './history';
import type { FeedbackCategory } from '@ktypes/feedback';
import type { FeedbackEntry } from './state';

// The preferences come from the developer's own words and from counts, never written by a model.
// Asked to turn "recusou X porque: sem escopo" into a positive preference, every local model tested
// (7B and 14B) sometimes inverted it ("usa escopo"); asked only which items repeat, the 7B models
// grouped unrelated ones (scope with language). So code proposes, and the developer picks what stays.

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  commits: 'Commit',
  branches: 'Branch',
  fixes: 'Fix',
  patterns: 'Review',
  guard: 'Guard',
  deploys: 'Deploy',
};

// counts say something only with enough accepted suggestions, and only when almost all agree
const MIN_ACCEPTED_FOR_FACTS = 5;
const STRONG_PERCENT = 90;
// "em português e sem escopo" holds two preferences: split on the separators people type between them
const REASON_SEPARATORS = /\s*(?:[;,]|\s+e\s+)\s*/i;
const MIN_PART_CHARS = 3;
// "(nas 8 mensagens aceitas)": the count changes between runs, the preference does not
const COUNT_SUFFIX = /\s*\(nas \d+ mensagens aceitas\)$/;

export function normalizeItem(text: string): string {
  return text.replace(COUNT_SUFFIX, '').toLowerCase().replace(/\s+/g, ' ').replace(/[.!]+$/, '').trim();
}

export function splitReason(reason: string): string[] {
  return reason
    .split(REASON_SEPARATORS)
    .map((part) => part.trim())
    .filter((part) => part.length >= MIN_PART_CHARS);
}

// Every reason the developer wrote, in their words, oldest first, labelled with what it was about.
export function reasonItems(entries: FeedbackEntry[]): string[] {
  return entries
    .filter((entry) => !entry.approved && entry.reason)
    .flatMap((entry) => splitReason(entry.reason).map((part) => `${CATEGORY_LABELS[entry.category]}: ${part}`));
}

// What the accepted commit messages have in common, counted by code (`describeCommitStyle`).
export function commitFactItems(entries: FeedbackEntry[]): string[] {
  const accepted = entries.filter((entry) => entry.category === 'commits' && entry.approved).map((entry) => entry.summary);
  if (accepted.length < MIN_ACCEPTED_FOR_FACTS) return [];
  const style = describeCommitStyle(accepted);
  if (!style) return [];
  const counted = `(nas ${style.total} mensagens aceitas)`;
  const items: string[] = [];
  if (style.conventionalPercent >= STRONG_PERCENT) {
    if (style.scopePercent <= 100 - STRONG_PERCENT) items.push(`Commit: sem escopo entre parênteses ${counted}`);
    else if (style.scopePercent >= STRONG_PERCENT) items.push(`Commit: com escopo entre parênteses ${counted}`);
  }
  if (style.language !== 'misto') items.push(`Commit: em ${style.language} ${counted}`);
  return items;
}

// Repeats (case, spacing and the count aside) keep their first occurrence: what the profile already has
// comes first, so it keeps its wording.
export function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeItem(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The preferences that two or more project profiles have word for word (case and spacing aside).
export function sharedByProjects(projects: { project: string; items: string[] }[], minProjects: number): string[] {
  const owners = new Map<string, { text: string; projects: Set<string> }>();
  for (const { project, items } of projects) {
    for (const item of items) {
      const key = normalizeItem(item);
      const entry = owners.get(key) ?? { text: item.replace(COUNT_SUFFIX, ''), projects: new Set<string>() };
      entry.projects.add(project);
      owners.set(key, entry);
    }
  }
  return [...owners.values()].filter((entry) => entry.projects.size >= minProjects).map((entry) => entry.text);
}
