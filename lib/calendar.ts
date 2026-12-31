import { useEffect, useState } from 'react';

/** The date and time of day the flat pages keep in a corner of the screen, as the games they're after do. */

export const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** What each part of the day is called, from the hour it starts. */
const TIMES: [number, string][] = [[0, 'Midnight'], [1, 'Late night'], [5, 'Early morning'], [8, 'Morning'], [12, 'Lunchtime'], [13, 'Afternoon'], [16, 'After school'], [18, 'Evening'], [22, 'Late night']];
export const timeOfDay = (now: Date) => [...TIMES].reverse().find(([from]) => now.getHours() >= from)?.[1] ?? '';

/** The time now, to within half a minute. */
export const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
};
