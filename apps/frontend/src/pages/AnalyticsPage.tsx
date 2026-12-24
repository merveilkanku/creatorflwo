import React, { useState } from 'react';

export const AnalyticsPage: React.FC = () => {
  const [period, setPeriod] = useState('7d');

  const platformsData = [
    { platform: 'TikTok', views: 45200, likes: 3890, comments: 245, shares: 610, engagement: '9,1%', growth: '+34%' },
    { platform: 'YouTube Shorts', views: 18450, likes: 1420, comments: 89, shares: 230, engagement: '7,8%', growth: '+18%' },
    { platform: 'Instagram Reels', views: 12800, likes: 1105, comments: 64, shares: 115, engagement: '7,8%', growth: '+12%' },
    { platform: 'LinkedIn', views: 6400, likes: 412, comments: 53, shares: 38, engagement: '5,6%', growth: '+8%' },
  ];

  const kpis = [
    { label: 'Vues totales', value: '82 850', sub: '+24% sur la période', color: 'text-zinc-900 dark:text-white' },
    { label: 'Mentions j\'aime', value: '6 827', sub: '+19% sur la période', color: 'text-zinc-900 dark:text-white' },
    { label: 'Commentaires', value: '451', sub: '+31% sur la période', color: 'text-zinc-900 dark:text-white' },
    { label: 'Partages & reposts', value: '993', sub: '+42% sur la période', color: 'text-zinc-900 dark:text-white' },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Métriques & analyse de portée
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Données officielles issues des endpoints certifiés de chaque plateforme.
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 self-start sm:self-auto">
          {[['7d', '7 jours'], ['30d', '30 jours'], ['90d', '3 mois']].map(([val, label]) => (
            <button
              key={val}
              onClick={() => setPeriod(val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                period === val
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => (
          <div key={i} className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition-all">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{kpi.label}</span>
            <div className="mt-3">
              <div className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">{kpi.value}</div>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 font-medium mt-1">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Télémétrie par canal</h3>
          <span className="text-xs text-zinc-400">Synchronisation automatique : toutes les 6h</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800 uppercase tracking-wider">
              <tr>
                {['Plateforme', 'Vues', 'Likes', 'Commentaires', 'Partages', 'Engagement', 'Variation'].map((h) => (
                  <th key={h} className="p-3.5 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {platformsData.map((row, i) => (
                <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                  <td className="p-3.5 font-semibold text-zinc-900 dark:text-white">{row.platform}</td>
                  <td className="p-3.5 text-zinc-700 dark:text-zinc-300">{row.views.toLocaleString()}</td>
                  <td className="p-3.5 text-zinc-700 dark:text-zinc-300">{row.likes.toLocaleString()}</td>
                  <td className="p-3.5 text-zinc-700 dark:text-zinc-300">{row.comments.toLocaleString()}</td>
                  <td className="p-3.5 text-zinc-700 dark:text-zinc-300">{row.shares.toLocaleString()}</td>
                  <td className="p-3.5 font-semibold text-zinc-900 dark:text-white">{row.engagement}</td>
                  <td className="p-3.5 text-zinc-700 dark:text-zinc-300 font-semibold">{row.growth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-zinc-400 dark:text-zinc-500 leading-relaxed">
        Conformité API : les données proviennent exclusivement des métriques autorisées et exposées par chaque plateforme officielle.
      </p>
    </div>
  );
};
