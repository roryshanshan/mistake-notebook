import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, RotateCcw, Sparkles } from 'lucide-react';
import { updateMistake } from '../api';
import type { MasteryStatus, MistakeRecord } from '../types';
import { MathText } from './MathText';

interface ReviewModeProps {
  items: MistakeRecord[];
  onUpdated: (record: MistakeRecord) => void;
  onExit: () => void;
}

export const ReviewMode: React.FC<ReviewModeProps> = ({ items, onUpdated, onExit }) => {
  const queue = useMemo(() => {
    const unmastered = items.filter((m) => m.mastery !== 'mastered');
    return unmastered.length > 0 ? unmastered : items;
  }, [items]);

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [doneCount, setDoneCount] = useState(0);

  if (queue.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-500">暂无可复习的错题，先去拍照收录几道吧！</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white"
        >
          返回错题本
        </button>
      </div>
    );
  }

  if (index >= queue.length) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-10 text-center shadow-xs">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">本轮复习完成！</h3>
        <p className="mt-1 text-sm text-slate-500">共复习 {doneCount} 道错题，继续保持！</p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setRevealed(false);
              setDoneCount(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            再来一轮
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            返回错题本
          </button>
        </div>
      </div>
    );
  }

  const current = queue[index];

  const handleRate = async (mastery: MasteryStatus) => {
    const updated = await updateMistake(current.id, { mastery, incrementReview: true });
    onUpdated(updated);
    setDoneCount((c) => c + 1);
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium text-blue-700">
          <Sparkles className="h-4 w-4" />
          遮挡答案重做模式 · 第 {index + 1} / {queue.length} 题
        </span>
        <button
          type="button"
          onClick={onExit}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-slate-600 hover:bg-slate-50"
        >
          退出复习
        </button>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${((index + 1) / queue.length) * 100}%` }}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            {current.subject}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {current.grade}
          </span>
          <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
            考点：{current.analysis.knowledgePoint.primary}
          </span>
        </div>

        {current.imageUrl && (
          <img
            src={current.imageUrl}
            alt="错题原图"
            className="mx-auto max-h-64 rounded-xl border border-slate-200 object-contain"
          />
        )}

        <div className="rounded-xl bg-slate-50 p-4">
          <MathText text={current.questionText} className="text-[15px] text-slate-900" />
        </div>

        {!revealed ? (
          <div className="pt-2 text-center">
            <p className="mb-3 text-xs text-slate-400">
              先在草稿纸上独立写出步骤，特别留意这题曾经踩过的坑
            </p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Eye className="h-4 w-4" />
              查看答案、错因与避坑指南
            </button>
          </div>
        ) : (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm">
              <div className="mb-1 text-xs font-semibold text-emerald-700">正确答案</div>
              <MathText text={current.correctAnswer} className="font-semibold text-emerald-950" />
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-sm">
              <div className="mb-1 text-xs font-semibold text-amber-800">这题的坑 & 避坑口诀</div>
              <MathText text={current.analysis.pitfalls.summary} className="text-amber-950" />
              <div className="mt-1.5 font-medium text-amber-900">
                <MathText text={current.analysis.pitfalls.avoidanceTip} />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
              <div className="mb-1 text-xs font-semibold text-slate-600">正确思路</div>
              <MathText text={current.analysis.whyWrong.correctApproach} />
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleRate('todo')}
                className="rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              >
                还是没做对（待复习）
              </button>
              <button
                type="button"
                onClick={() => handleRate('reviewing')}
                className="rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-100"
              >
                有点卡壳（巩固中）
              </button>
              <button
                type="button"
                onClick={() => handleRate('mastered')}
                className="rounded-xl border border-emerald-200 bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                完全掌握！
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
