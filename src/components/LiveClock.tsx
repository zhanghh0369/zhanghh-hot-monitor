/**
 * LiveClock — 实时时钟，体现"捕猎热点"的实时感
 */
import { useState, useEffect } from 'react';

export function LiveClock() {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');
  const timeStr = `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
  const dateStr = time.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', weekday: 'short' });

  return (
    <div className="live-clock" aria-label={`当前时间 ${timeStr}`}>
      <span className="live-clock__dot" aria-hidden="true" />
      <span className="live-clock__time">{timeStr}</span>
      <span className="live-clock__date">{dateStr}</span>
    </div>
  );
}
