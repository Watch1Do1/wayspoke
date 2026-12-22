export type RaceCalendarDiscipline = 'road' | 'gravel' | 'cx' | 'mtb';

export interface MajorRace {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  discipline: RaceCalendarDiscipline;
  location: string;
  field: string;
}

/**
 * Curated marquee 2027 events. Dates follow the published UCI WorldTour
 * calendars, Unbound Gravel, Leadville Trail 100 MTB, and the 2027 UCI Worlds.
 */
export const MAJOR_RACES_2027: MajorRace[] = [
  {
    id: 'tdu-2027',
    name: 'Tour Down Under',
    startDate: '2027-01-19',
    endDate: '2027-01-24',
    discipline: 'road',
    location: 'Australia',
    field: "Men's & Women's WorldTour",
  },
  {
    id: 'omloop-2027',
    name: 'Omloop Het Nieuwsblad',
    startDate: '2027-02-27',
    endDate: '2027-02-27',
    discipline: 'road',
    location: 'Belgium',
    field: "Men's & Women's WorldTour",
  },
  {
    id: 'strade-2027',
    name: 'Strade Bianche',
    startDate: '2027-03-06',
    endDate: '2027-03-06',
    discipline: 'road',
    location: 'Italy',
    field: "Men's & Women's WorldTour",
  },
  {
    id: 'msr-2027',
    name: 'Milan-San Remo',
    startDate: '2027-03-20',
    endDate: '2027-03-20',
    discipline: 'road',
    location: 'Italy',
    field: "Men's & Women's WorldTour",
  },
  {
    id: 'flanders-2027',
    name: 'Tour of Flanders',
    startDate: '2027-04-04',
    endDate: '2027-04-04',
    discipline: 'road',
    location: 'Belgium',
    field: "Men's & Women's WorldTour",
  },
  {
    id: 'roubaix-2027',
    name: 'Paris-Roubaix',
    startDate: '2027-04-11',
    endDate: '2027-04-11',
    discipline: 'road',
    location: 'France',
    field: "Men's & Women's WorldTour",
  },
  {
    id: 'giro-2027',
    name: "Giro d'Italia",
    startDate: '2027-05-08',
    endDate: '2027-05-30',
    discipline: 'road',
    location: 'Italy',
    field: "Men's Grand Tour",
  },
  {
    id: 'giro-women-2027',
    name: "Giro d'Italia Women",
    startDate: '2027-05-29',
    endDate: '2027-06-06',
    discipline: 'road',
    location: 'Italy',
    field: "Women's Grand Tour",
  },
  {
    id: 'unbound-2027',
    name: 'Unbound Gravel',
    startDate: '2027-06-05',
    endDate: '2027-06-05',
    discipline: 'gravel',
    location: 'Emporia, KS',
    field: 'Gravel',
  },
  {
    id: 'tdf-2027',
    name: 'Tour de France',
    startDate: '2027-07-02',
    endDate: '2027-07-25',
    discipline: 'road',
    location: 'France',
    field: "Men's Grand Tour",
  },
  {
    id: 'tdff-2027',
    name: 'Tour de France Femmes',
    startDate: '2027-07-30',
    endDate: '2027-08-07',
    discipline: 'road',
    location: 'France',
    field: "Women's Grand Tour",
  },
  {
    id: 'leadville-2027',
    name: 'Leadville Trail 100 MTB',
    startDate: '2027-08-14',
    endDate: '2027-08-14',
    discipline: 'mtb',
    location: 'Leadville, CO',
    field: 'MTB',
  },
  {
    id: 'worlds-2027',
    name: 'UCI Road World Championships',
    startDate: '2027-08-24',
    endDate: '2027-09-05',
    discipline: 'road',
    location: 'Haute-Savoie, France',
    field: "Men's & Women's Worlds",
  },
  {
    id: 'vuelta-2027',
    name: 'Vuelta a España',
    startDate: '2027-09-04',
    endDate: '2027-09-26',
    discipline: 'road',
    location: 'Spain',
    field: "Men's Grand Tour",
  },
];

export function localTodayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function daysUntilLocal(isoDate: string, todayIso = localTodayIso()): number {
  const [fy, fm, fd] = todayIso.split('-').map(Number);
  const [ty, tm, td] = isoDate.split('-').map(Number);
  const from = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const to = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((to - from) / 86400000);
}

export interface UpcomingRace extends MajorRace {
  countdownDays: number;
  countdownLabel: string;
  dateLabel: string;
}

function formatRaceDates(startDate: string, endDate: string): string {
  const start = formatShortDate(startDate);
  if (startDate === endDate) return start;
  const end = formatShortDate(endDate);
  return `${start} – ${end}`;
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function upcomingMajorRaces(limit = 8, todayIso = localTodayIso()): UpcomingRace[] {
  return MAJOR_RACES_2027.filter((race) => race.endDate >= todayIso)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, limit)
    .map((race) => {
      const startIn = daysUntilLocal(race.startDate, todayIso);
      const endIn = daysUntilLocal(race.endDate, todayIso);
      let countdownDays = startIn;
      let countdownLabel = '';
      if (startIn > 1) countdownLabel = `${startIn} days`;
      else if (startIn === 1) countdownLabel = 'Tomorrow';
      else if (startIn === 0) countdownLabel = 'Today';
      else if (endIn >= 0) {
        countdownDays = 0;
        countdownLabel = 'Live now';
      } else {
        countdownLabel = 'Finished';
      }
      return {
        ...race,
        countdownDays,
        countdownLabel,
        dateLabel: formatRaceDates(race.startDate, race.endDate),
      };
    });
}
