
import dayjs from 'dayjs';

export function formatSmartTime(date: string | Date): string {
  const d = dayjs(date);
  const now = dayjs();
  
  if (d.isSame(now, 'day')) {
    return `今天 ${d.format('HH:mm')}`;
  } else if (d.isSame(now, 'year')) {
    return d.format('MM-DD HH:mm');
  } else {
    return d.format('YYYY-MM-DD HH:mm');
  }
}
