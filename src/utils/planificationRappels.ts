import type { Treatment } from '../types/modeles';

import {
  addDaysToKey,
  combineDateAndTime,
  isValidDateKey,
  isValidTime,
  toDateKey,
} from './utilitairesDate';

export interface RappelPlanifie {
  time: string;
  date: Date;
}

export function calculerRappels(
  treatment: Treatment,
  now: Date = new Date(),
  horizonDays = 30
): RappelPlanifie[] {
  if (!treatment.active) return [];

  if (!isValidDateKey(treatment.startDate)) {
    return [];
  }

  if (
    treatment.endDate &&
    !isValidDateKey(treatment.endDate)
  ) {
    return [];
  }

  if (
    treatment.endDate &&
    treatment.endDate < treatment.startDate
  ) {
    return [];
  }

  if (!Number.isInteger(horizonDays) || horizonDays < 1) {
    return [];
  }

  const today = toDateKey(now);

  const firstDay =
    treatment.startDate > today
      ? treatment.startDate
      : today;

  const horizonEnd = addDaysToKey(
    firstDay,
    horizonDays - 1
  );

  const lastDay =
    treatment.endDate &&
    treatment.endDate < horizonEnd
      ? treatment.endDate
      : horizonEnd;

  if (lastDay < firstDay) return [];

  const times = [...new Set(treatment.times)]
    .filter(isValidTime)
    .sort();

  const reminders: RappelPlanifie[] = [];

  let currentDay = firstDay;

  while (currentDay <= lastDay) {
    for (const time of times) {
      const date = combineDateAndTime(
        currentDay,
        time
      );

      if (!date || date.getTime() <= now.getTime()) {
        continue;
      }

      reminders.push({
        time,
        date,
      });
    }

    currentDay = addDaysToKey(currentDay, 1);
  }

  return reminders.sort(
    (a, b) => a.date.getTime() - b.date.getTime()
  );
}
