import React from 'react';
import { AlertCircle, BarChart3, BookOpen, CheckCircle2, Clock, Target } from 'lucide-react';
import type { StatsData } from '../types';

interface AnalyticsViewProps {
  stats: StatsData | null;
  onFilterBySubject: (subject: string) => void;
  onStartReview: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  stats,
  onFilterBySubject,
  onStartReview,
}) => {
  if (!stats) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        正在加载学情统计...
      </div>
    );
  }

  const masteryRate =
    stats.total > 0 ? Math.round((stats.byMastery.mastered / stats.total) * 100) : 0;

  const subjectEntries = Object.entries(stats.bySubject).sort((a, b) => b[1] - a[1]);
  const maxErrCount = Math.max(1, ...stats.topErrorTypes.map((e) => e.count));

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>累计收录错题</span>
            <BookOpen className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="mt-1 text-xs text-slate-400">
            待复习 {stats.byMastery.todo} · 巩固中 {stats.byMastery.reviewing}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>已掌握比例</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{masteryRate}%</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${masteryRate}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>高频薄弱考点</span>
            <Target className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 truncate text-base font-bold text-slate-900">
            {stats.weakKnowledgePoints[0]?.name || '暂无'}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {stats.weakKnowledgePoints[0]
              ? `${stats.weakKnowledgePoints[0].subject} · 错题 ${stats.weakKnowledgePoints[0].count} 道`
              : '继续积累错题'}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-600 to-indigo-600 p-4 text-white shadow-2xs">
          <div className="flex items-center justify-between text-xs text-blue-100">
            <span>待巩固复习</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-1 text-2xl font-bold">
            {stats.byMastery.todo + stats.byMastery.reviewing} 道
          </div>
          <button
            type="button"
            onClick={onStartReview}
            className="mt-2 w-full rounded-lg bg-white/20 py-1.5 text-xs font-semibold text-white hover:bg-white/30"
          >
            立即进入刷题复习
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Weak Knowledge Points */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">薄弱知识点排行</h3>
          </div>
          {stats.weakKnowledgePoints.length === 0 ? (
            <p className="text-sm text-slate-400">暂无数据</p>
          ) : (
            <div className="space-y-3">
              {stats.weakKnowledgePoints.map((kp, i) => (
                <div
                  key={kp.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-800">{kp.name}</div>
                      <div className="text-xs text-slate-500">{kp.subject}</div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-semibold text-rose-600">
                      未掌握 {kp.unmastered} / {kp.count}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top Error Types & Subject Distribution */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-4 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              <h3 className="text-base font-bold text-slate-900">高频错因分布</h3>
            </div>
            <div className="space-y-3">
              {stats.topErrorTypes.map((err) => (
                <div key={err.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{err.name}</span>
                    <span className="text-slate-500">{err.count} 次</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{ width: `${Math.max(12, (err.count / maxErrCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h3 className="mb-3 text-base font-bold text-slate-900">各学科错题数</h3>
            <div className="flex flex-wrap gap-2">
              {subjectEntries.map(([subject, count]) => (
                <button
                  key={subject}
                  type="button"
                  onClick={() => onFilterBySubject(subject)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <span>{subject}</span>
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-bold text-blue-600">
                    {count}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
