import React, { useState } from 'react';

export const CalendarPage: React.FC = () => {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');

  const scheduledEvents = [
    { day: 24, time: '18:00', title: '5 Outils de productivité (Shorts)', platform: 'YouTube Shorts', color: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800' },
    { day: 25, time: '12:30', title: 'Optimisation éditoriale (Reels)', platform: 'Instagram Reels', color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' },
    { day: 26, time: '09:00', title: 'Automatisation raisonnée', platform: 'LinkedIn', color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' },
    { day: 27, time: '19:15', title: 'Format vidéo court', platform: 'TikTok', color: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700' },
  ];

  const views = [
    { id: 'month', label: 'Mois' },
    { id: 'week', label: 'Semaine' },
    { id: 'day', label: 'Jour' },
  ] as const;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Planning éditorial
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Visualisation chronologique des parutions programmées par canal.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <span className="text-sm font-semibold text-zinc-900 dark:text-white">Novembre 2026</span>
          <div className="flex gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60">
            {views.map((v) => (
              <button
                key={v.id}
                onClick={() => setViewMode(v.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  viewMode === v.id
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/50 text-center py-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          {Array.from({ length: 35 }).map((_, i) => {
            const dayNum = (i % 30) + 1;
            const events = scheduledEvents.filter((e) => e.day === dayNum);
            const isToday = dayNum === 24;

            return (
              <div
                key={i}
                className={`min-h-[105px] p-2 transition-colors ${
                  isToday
                    ? 'bg-zinc-50 dark:bg-zinc-800/50'
                    : 'bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/30'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-[11px] font-semibold ${
                      isToday
                        ? 'w-5 h-5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 flex items-center justify-center text-[10px]'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {dayNum}
                  </span>
                </div>

                <div className="space-y-1">
                  {events.map((ev, idx) => (
                    <div
                      key={idx}
                      className={`p-1.5 rounded-lg border text-[10px] ${ev.color}`}
                    >
                      <div className="font-semibold truncate text-[9px] uppercase tracking-wide">{ev.platform}</div>
                      <div className="opacity-70 text-[9px]">{ev.time}</div>
                      <div className="truncate mt-0.5 font-medium">{ev.title}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
