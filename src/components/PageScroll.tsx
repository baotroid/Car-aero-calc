import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';

/** Pointer-accessible fallback when an embedded host consumes wheel / page keys. */
export function PageScroll() {
  const { t } = useI18n();
  const [edges, setEdges] = useState({ up: false, down: false });

  useEffect(() => {
    const measure = () => {
      const scroller = document.scrollingElement;
      if (!scroller) return;
      const up = scroller.scrollTop > 2;
      const down = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 2;
      setEdges((previous) => previous.up === up && previous.down === down ? previous : { up, down });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  if (!edges.up && !edges.down) return null;
  const move = (direction: number) => window.scrollBy({
    top: Math.max(100, document.documentElement.clientHeight - 180) * direction,
    behavior: 'instant',
  });
  return <div className="page-scroll">
    {(['up', 'down'] as const).map((direction) => {
      const label = t(direction === 'up' ? 'confirm.scrollUp' : 'confirm.scrollDown');
      return <button type="button" className="icon-btn" key={direction} disabled={!edges[direction]} aria-label={label} title={label}
        onClick={() => move(direction === 'up' ? -1 : 1)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d={direction === 'up' ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>;
    })}
  </div>;
}
