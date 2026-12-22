import { ExternalLink, MessageSquare, Trophy } from 'lucide-react';
import { disciplineLabel, RacingItem, racingDiscussDraft } from '../../services/racing';
import { useApp } from '../../store/AppContext';
import { formatRelativeTime } from '../../utils/format';
import { SafeImage } from '../ui/Primitives';

export function ProRacingFeedCard({ item }: { item: RacingItem }) {
  const { navigate } = useApp();

  return (
    <article className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden">
      {item.imageUrl && (
        <SafeImage src={item.imageUrl} alt="" className="w-full aspect-[16/7] max-h-40" />
      )}
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#222629] text-[#E09F3E] text-[11px] font-semibold">
            <Trophy className="w-3 h-3" aria-hidden="true" />
            Pro Racing
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EFEAE0] text-[#222629] text-[11px] font-semibold">
            {item.source}
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E8F0EC] text-[#1F4E3D] text-[11px] font-semibold">
            {disciplineLabel(item.discipline)}
          </span>
          <span className="text-[11px] text-[#6A645B] tabular-nums ml-auto">
            {formatRelativeTime(item.publishedAt)}
          </span>
        </div>
        <h3 className="text-[17px] font-semibold text-[#222629] leading-snug">{item.title}</h3>
        {item.excerpt && (
          <p className="text-sm text-[#5C5852] mt-1.5 leading-relaxed line-clamp-2">{item.excerpt}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 mt-3.5">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#1F4E3D] text-[#FDFBF7] text-xs font-semibold hover:bg-[#183D30] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Read report
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => navigate('home', { draftPostContent: racingDiscussDraft(item) })}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#EFEAE0] text-[#222629] text-xs font-semibold hover:bg-[#E4DDD0] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#1F4E3D]" aria-hidden="true" />
            Discuss
          </button>
        </div>
      </div>
    </article>
  );
}
