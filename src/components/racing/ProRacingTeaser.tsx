import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { fetchRacingFeed, RacingItem } from '../../services/racing';
import { useApp } from '../../store/AppContext';
import { formatRelativeTime } from '../../utils/format';

export function ProRacingTeaser() {
  const { navigate } = useApp();
  const [items, setItems] = useState<RacingItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchRacingFeed()
      .then((feed) => {
        if (!cancelled) setItems(feed.items.slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-4 sm:p-5"
      aria-labelledby="pro-racing-teaser-heading"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2
          id="pro-racing-teaser-heading"
          className="inline-flex items-center gap-2 text-base font-semibold text-[#222629]"
        >
          <Trophy className="w-4 h-4 text-[#E09F3E]" aria-hidden="true" />
          Pro Racing
        </h2>
        <button
          type="button"
          onClick={() => navigate('racing')}
          className="text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap shrink-0"
        >
          See all racing →
        </button>
      </div>
      <div className="divide-y divide-[#ECE6DA]">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate('racing')}
            className="w-full text-left py-2.5 first:pt-0 last:pb-0 group"
          >
            <p className="text-sm font-medium text-[#222629] group-hover:text-[#1F4E3D] leading-snug line-clamp-2">
              {item.title}
            </p>
            <p className="text-xs text-[#6A645B] mt-1">
              {item.source}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              {item.kind === 'results' ? 'Results' : 'News'}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              {formatRelativeTime(item.publishedAt)}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
