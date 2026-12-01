import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  formatISO,
  getDay,
  nextDay,
  parseISO,
  subWeeks,
} from 'date-fns';
import type {
  GitHubActivityDay,
  GitHubActivityMonthLabel,
  GitHubActivityWeek,
  WeekdayIndex,
} from '~/types';

export const MAX_LEVEL = 4;
export const BLOCK_SIZE = 10.24;
export const BLOCK_MARGIN = 3;
export const BLOCK_RADIUS = 2;
export const FONT_SIZE = 14;
export const LABEL_HEIGHT = FONT_SIZE + 8;
export const CALENDAR_HEIGHT =
  LABEL_HEIGHT + (BLOCK_SIZE + BLOCK_MARGIN) * 7 - BLOCK_MARGIN;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function colorScale(): string[] {
  const start = 'var(--theme-background)';
  const end = 'var(--theme-accent)';
  return [...Array(MAX_LEVEL + 1).keys()].map((i) => {
    if (i === 0) return start;
    if (i === MAX_LEVEL) return end;
    const pos = parseFloat(((i / MAX_LEVEL) * 100).toFixed(2));
    return `color-mix(in oklab, ${end} ${pos}%, ${start})`;
  });
}

// Levels are relative to the user's own activity (quartiles of non-zero days).
function calcLevels(activities: GitHubActivityDay[]): GitHubActivityDay[] {
  const counts = activities
    .map((a) => a.count)
    .filter((c) => c > 0)
    .sort((a, b) => a - b);
  if (counts.length === 0) return activities;
  const thresholds = [...Array(MAX_LEVEL).keys()].map(
    (i) => counts[Math.ceil(((i + 1) / MAX_LEVEL) * counts.length) - 1]!,
  );
  return activities.map((a) => {
    if (a.count === 0) return { ...a, level: 0 };
    let level = 1;
    for (let i = 1; i < thresholds.length; i++) {
      if (a.count > thresholds[i - 1]!) level = i + 1;
    }
    return { ...a, level: Math.min(level, MAX_LEVEL) as GitHubActivityDay['level'] };
  });
}

function fillHoles(activities: GitHubActivityDay[]): GitHubActivityDay[] {
  const byDate = new Map(activities.map((a) => [a.date, a]));
  return eachDayOfInterval({
    start: parseISO(activities[0]!.date),
    end: parseISO(activities[activities.length - 1]!.date),
  }).map((day) => {
    const date = formatISO(day, { representation: 'date' });
    return byDate.get(date) ?? { date, count: 0, level: 0 };
  });
}

function groupByWeeks(
  activities: GitHubActivityDay[],
  weekStart: WeekdayIndex = 0,
): GitHubActivityWeek[] {
  const days = fillHoles(activities);
  const firstDate = parseISO(days[0]!.date);
  const firstCalendarDate =
    getDay(firstDate) === weekStart
      ? firstDate
      : subWeeks(nextDay(firstDate, weekStart), 1);
  // Left-pad so every week starts on `weekStart`.
  const padded: GitHubActivityWeek = [
    ...Array<undefined>(differenceInCalendarDays(firstDate, firstCalendarDate)).fill(
      undefined,
    ),
    ...days,
  ];
  return [...Array(Math.ceil(padded.length / 7)).keys()].map((w) =>
    padded.slice(w * 7, w * 7 + 7),
  );
}

function getMonthLabels(weeks: GitHubActivityWeek[]): GitHubActivityMonthLabel[] {
  const minWeeks = 3;
  const labels: GitHubActivityMonthLabel[] = [];
  weeks.forEach((week, weekIndex) => {
    const first = week.find((day) => day !== undefined);
    if (!first) return;
    const label = MONTHS[parseISO(first.date).getMonth()]!;
    if (labels[labels.length - 1]?.label !== label) labels.push({ weekIndex, label });
  });
  return labels.filter(({ weekIndex }, i) => {
    // Drop the first/last label when its month has too few columns to fit the text.
    if (i === 0)
      return labels[1] !== undefined && labels[1].weekIndex - weekIndex >= minWeeks;
    if (i === labels.length - 1) return weeks.length - weekIndex >= minWeeks;
    return true;
  });
}

export function renderCalendar(contributions: GitHubActivityDay[]) {
  const activities = calcLevels(contributions);
  const weeks = groupByWeeks(activities);
  const colors = colorScale();
  const step = BLOCK_SIZE + BLOCK_MARGIN;
  const width = weeks.length * step - BLOCK_MARGIN;

  const monthText = getMonthLabels(weeks)
    .map(
      ({ label, weekIndex }) =>
        `<text x="${step * weekIndex}" y="0" dominant-baseline="hanging" fill="currentColor">${label}</text>`,
    )
    .join('');

  const cells = weeks
    .map((week, weekIndex) => {
      const rects = week
        .map((day, dayIndex) =>
          day
            ? `<rect class="stroke-foreground/10 activity-cell" x="0" y="${LABEL_HEIGHT + step * dayIndex}" width="${BLOCK_SIZE}" height="${BLOCK_SIZE}" rx="${BLOCK_RADIUS}" ry="${BLOCK_RADIUS}" fill="${colors[day.level]}" data-date="${day.date}" data-count="${day.count}"></rect>`
            : '',
        )
        .join('');
      return `<g transform="translate(${step * weekIndex}, 0)">${rects}</g>`;
    })
    .join('');

  const svg = `<svg class="block" width="${width}" height="${CALENDAR_HEIGHT}" viewBox="0 0 ${width} ${CALENDAR_HEIGHT}" font-size="${FONT_SIZE}"><g>${monthText}</g>${cells}</svg>`;

  const first = parseISO(contributions[0]!.date);
  const last = parseISO(contributions[contributions.length - 1]!.date);
  const range = `${format(first, 'MMM yyyy')} – ${format(last, 'MMM yyyy')}`;

  return { svg, range };
}
