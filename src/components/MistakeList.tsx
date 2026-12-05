import React from 'react';
import { AlertTriangle, BookOpen, Camera, ChevronRight, Image as ImageIcon, Search } from 'lucide-react';
import { masteryLabel } from '../api';
import { SUBJECTS, type MasteryStatus, type MistakeRecord } from '../types';
import { MathText } from './MathText';

interface MistakeListProps {
  items: MistakeRecord[];
  total: number;
  loading: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  selectedSubject: string;
  selectedMastery: string;
  searchQuery: string;
  onSubjectChange: (s: string) => void;
  onMasteryChange: (m: string) => void;
  onSearchChange: (q: string) => void;
  onSelect: (record: MistakeRecord) => void;
  onOpenUpload: () => void;
}

function masteryBadgeClass(status: MasteryStatus): string {
  switch (status) {
    case 'todo':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'reviewing':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'mastered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export const MistakeList: React.FC<MistakeListProps> = ({
  items,
  total,
  loading,
  loadingMore,
  onLoadMore,
  selectedSubject,
  selectedMastery,
  searchQuery,
  onSubjectChange,
  onMasteryChange,
  onSearchChange,
  onSelect,
  onOpenUpload,
}) => {
  return (
    <div className="space-y-4">
      {/* Search & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="搜索题干、知识点、错因、坑点关键词..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {[
              { id: 'all', label: '全部状态' },
              { id: 'todo', label: '待复习' },
              { id: 'reviewing', label: '巩固中' },
              { id: 'mastered', label: '已掌握' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onMasteryChange(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  selectedMastery === tab.id
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['全部', ...SUBJECTS].map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => onSubjectChange(subj)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedSubject === subj
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* Cards */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">还没有匹配的错题</h3>
          <p className="mt-1 text-sm text-slate-500">
            点击下方按钮拍照、上传图片或直接 Ctrl+V / ⌘+V 粘贴错题截图
          </p>
          <button
            type="button"
            onClick={onOpenUpload}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Camera className="h-4 w-4" />
            拍照传第一道错题
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              onClick={() => onSelect(item)}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
            >
              <div className="space-y-3">
                {/* Header Badges */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {item.subject}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.grade}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${masteryBadgeClass(
                      item.mastery
                    )}`}
                  >
                    {masteryLabel(item.mastery)}
                  </span>
                  {item.imageUrl && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-600">
                      <ImageIcon className="h-3 w-3" />
                      含原图
                    </span>
                  )}
                  <span className="ml-auto text-[11px] text-slate-400">
                    {new Date(item.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>

                {/* Question Preview */}
                <div className="line-clamp-3 text-sm text-slate-800">
                  <MathText text={item.questionText} />
                </div>

                {/* Knowledge Point & Error Type */}
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                    <BookOpen className="h-3 w-3" />
                    {item.analysis.knowledgePoint.primary}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
                    错因：{item.analysis.whyWrong.errorType}
                  </span>
                </div>

                {/* Pitfall Summary */}
                <div className="flex items-start gap-1.5 rounded-xl bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <div className="line-clamp-2">
                    <MathText text={item.analysis.pitfalls.summary} />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                <span>
                  含 {item.analysis.relatedKnowledgePoints.length} 个同类知识点 ·{' '}
                  {item.analysis.similarProblems.length} 道同类变式题
                </span>
                <span className="inline-flex items-center gap-0.5 font-medium text-blue-600 group-hover:translate-x-0.5 transition">
                  查看五维解析
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="flex flex-col items-center gap-2 py-2 text-xs text-slate-500">
          <span>
            已显示 {items.length} / {total} 道
          </span>
          {items.length < total && (
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingMore ? '加载中…' : '加载更多'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
