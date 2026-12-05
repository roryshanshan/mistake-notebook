import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Lightbulb,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Star,
  Trash2,
  ZoomIn,
  X,
} from 'lucide-react';
import { masteryLabel, reanalyzeMistake, updateMistake } from '../api';
import type { MasteryStatus, MistakeRecord } from '../types';
import { MathText } from './MathText';

interface MistakeDetailProps {
  record: MistakeRecord;
  onBack: () => void;
  onUpdated: (record: MistakeRecord, notice?: string) => void;
  onDeleted: (id: string) => void;
  onOpenSettings: () => void;
}

const MASTERY_OPTIONS: { value: MasteryStatus; label: string; style: string }[] = [
  { value: 'todo', label: '待复习', style: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'reviewing', label: '巩固中', style: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'mastered', label: '已掌握', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

export const MistakeDetail: React.FC<MistakeDetailProps> = ({
  record,
  onBack,
  onUpdated,
  onDeleted,
  onOpenSettings,
}) => {
  const [notes, setNotes] = useState(record.notes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [openSolutions, setOpenSolutions] = useState<Record<number, boolean>>({});
  const [openRealExams, setOpenRealExams] = useState<Record<number, boolean>>({});
  const [zoomImage, setZoomImage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { analysis } = record;

  const handleMasteryChange = async (mastery: MasteryStatus) => {
    try {
      const updated = await updateMistake(record.id, { mastery, incrementReview: true });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新状态失败');
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      const updated = await updateMistake(record.id, { notes });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存备注失败');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleReanalyze = async () => {
    setReanalyzing(true);
    setError(null);
    try {
      const res = await reanalyzeMistake(record.id);
      onUpdated(res.record, res.notice);
    } catch (err) {
      setError(err instanceof Error ? err.message : '重新解析失败');
    } finally {
      setReanalyzing(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          返回错题列表
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1">
            {MASTERY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleMasteryChange(opt.value)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  record.mastery === opt.value
                    ? opt.style + ' border shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleReanalyze}
            disabled={reanalyzing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
          >
            {reanalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            重新 AI 解析
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            打印
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('确定要删除这道错题吗？')) {
                onDeleted(record.id);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {record.analysisSource === 'demo' && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <span>
            当前为<strong>演示模式</strong>解析结果。配置自己的视觉 AI 密钥后，点击「重新 AI 解析」即可获得真实读图解题。
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-lg bg-amber-600 px-2.5 py-1 font-medium text-white hover:bg-amber-700"
          >
            配置 AI 密钥
          </button>
        </div>
      )}

      {/* Original Question Card */}
      <section className="print-break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white">
            {record.subject}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {record.grade}
          </span>
          <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
            {analysis.knowledgePoint.primary}
          </span>
          <span className="ml-auto text-xs text-slate-400">
            复习 {record.reviewCount} 次 · 状态：{masteryLabel(record.mastery)}
          </span>
        </div>

        <div className={`grid gap-5 ${record.imageUrl ? 'lg:grid-cols-12' : ''}`}>
          {record.imageUrl && (
            <div className="lg:col-span-5">
              <div
                onClick={() => setZoomImage(true)}
                className="group relative cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                <img
                  src={record.imageUrl}
                  alt="原题照片"
                  className="max-h-72 w-full object-contain"
                />
                <span className="no-print absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/70 px-2 py-1 text-[11px] text-white opacity-90 group-hover:opacity-100">
                  <ZoomIn className="h-3 w-3" />
                  放大原图
                </span>
              </div>
            </div>
          )}

          <div className={record.imageUrl ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
            <div>
              <h3 className="mb-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                原题题干
              </h3>
              <MathText text={record.questionText} className="text-[15px] text-slate-900" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-3">
                <div className="mb-1 text-xs font-semibold text-rose-700">我的错误作答</div>
                <MathText text={record.studentAnswer || '未填写'} className="text-sm text-rose-900" />
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                <div className="mb-1 text-xs font-semibold text-emerald-700">正确答案</div>
                <MathText text={record.correctAnswer} className="text-sm font-medium text-emerald-900" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dimension 1: Why Wrong */}
      <section className="print-break-inside-avoid rounded-2xl border border-rose-200/80 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <AlertCircle className="h-4 w-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900">1. 为啥错 · 错因深度诊断</h3>
          <span className="rounded-full bg-rose-100 px-3 py-0.5 text-xs font-semibold text-rose-700">
            {analysis.whyWrong.errorType}
          </span>
        </div>

        <div className="space-y-3.5 text-sm text-slate-700">
          <div className="rounded-xl bg-rose-50/60 p-3.5">
            <div className="mb-1 text-xs font-semibold text-rose-700">核心错因</div>
            <MathText text={analysis.whyWrong.diagnosis} />
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
            <div className="mb-1 text-xs font-semibold text-slate-600">出错卡点定位</div>
            <MathText text={analysis.whyWrong.wrongStep} />
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
            <div className="mb-1 text-xs font-semibold text-emerald-700">正确解题步骤</div>
            <MathText text={analysis.whyWrong.correctApproach} />
          </div>
        </div>
      </section>

      {/* Dimension 2 & 3: Knowledge Point + Related Knowledge Points */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="print-break-inside-avoid rounded-2xl border border-blue-200/80 bg-white p-5 shadow-2xs lg:col-span-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <BookOpen className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">2. 属于什么知识点</h3>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-lg font-bold text-blue-700">
                {analysis.knowledgePoint.primary}
              </div>
              <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                <span>{analysis.knowledgePoint.chapter}</span>
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < analysis.knowledgePoint.difficulty
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-200'
                      }`}
                    />
                  ))}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-blue-50/70 p-3.5 text-sm text-slate-700">
              <div className="mb-1 text-xs font-semibold text-blue-700">核心公式 / 考点浓缩</div>
              <MathText text={analysis.knowledgePoint.coreSummary} />
            </div>
          </div>
        </section>

        <section className="print-break-inside-avoid rounded-2xl border border-violet-200/80 bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
              <GitBranch className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">3. 同类知识点是啥 · 关联与易混对比</h3>
          </div>

          <div className="space-y-2.5">
            {analysis.relatedKnowledgePoints.map((kp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-violet-100 bg-violet-50/40 p-3.5 text-sm"
              >
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{kp.name}</span>
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-medium text-violet-700">
                    {kp.relation}
                  </span>
                </div>
                <MathText text={kp.difference} className="text-slate-600" />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Dimension 4: Pitfalls */}
      <section className="print-break-inside-avoid rounded-2xl border border-amber-200/90 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900">4. 这题的坑是啥 · 避坑指南</h3>
        </div>

        <div className="space-y-3 text-sm">
          <div className="rounded-xl bg-amber-50 p-3.5 font-medium text-amber-950">
            <MathText text={analysis.pitfalls.summary} />
          </div>

          <ul className="space-y-2">
            {analysis.pitfalls.traps.map((trap, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-xl border border-amber-100 bg-white px-3.5 py-2.5 text-slate-700"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">
                  {i + 1}
                </span>
                <MathText text={trap} />
              </li>
            ))}
          </ul>

          <div className="flex items-start gap-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 p-3.5 text-white">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="text-sm font-medium">
              <MathText text={analysis.pitfalls.avoidanceTip} className="text-white" />
            </div>
          </div>
        </div>
      </section>

      {/* Dimension 5: Similar Problems */}
      <section className="print-break-inside-avoid rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">5. 同类题解析 · 举一反三自测</h3>
              <p className="text-xs text-slate-500">先自己动笔做一遍，再展开查看答案与解析</p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {analysis.similarProblems.map((prob, idx) => {
            const isOpen = Boolean(openSolutions[idx]);
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-emerald-100 bg-emerald-50/30"
              >
                <div className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-emerald-900">
                      <MathText inline text={prob.title} />
                    </span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                      防坑提示：<MathText inline text={prob.trapNote} />
                    </span>
                  </div>
                  <MathText text={prob.question} className="text-sm text-slate-800" />
                  <div className="no-print pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      {isOpen ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          收起答案与解析
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          查看答案与解析
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-2 border-t border-emerald-100 bg-white p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      参考答案：
                      <MathText inline text={prob.answer} className="text-emerald-900" />
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 text-slate-700">
                      <MathText text={prob.solution} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Dimension 6: Three Real Exam Problems */}
      <section className="print-break-inside-avoid rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">6. 同类真题演练 · 精选三道</h3>
              <p className="text-xs text-slate-500">
                按基础 → 中等 → 拔高梯度出题，限时独立完成后再对答案
              </p>
            </div>
          </div>

          {analysis.realExamProblems && analysis.realExamProblems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const allOpen = analysis.realExamProblems!.every((_, i) => openRealExams[i]);
                const next: Record<number, boolean> = {};
                analysis.realExamProblems!.forEach((_, i) => {
                  next[i] = !allOpen;
                });
                setOpenRealExams(next);
              }}
              className="no-print rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              {analysis.realExamProblems.every((_, i) => openRealExams[i])
                ? '收起全部真题解析'
                : '展开全部真题解析'}
            </button>
          )}
        </div>

        {!analysis.realExamProblems || analysis.realExamProblems.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-xs text-indigo-800">
            <span>这道旧错题还没有生成 3 道同类真题，点击右侧按钮可立即由 AI 补全。</span>
            <button
              type="button"
              onClick={handleReanalyze}
              disabled={reanalyzing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {reanalyzing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              立即生成 3 道同类真题
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {analysis.realExamProblems.map((exam, idx) => {
              const isOpen = Boolean(openRealExams[idx]);
              const diffStyle =
                exam.difficulty.includes('拔高') || exam.difficulty.includes('难')
                  ? 'bg-rose-100 text-rose-700'
                  : exam.difficulty.includes('中')
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-700';

              return (
                <div
                  key={idx}
                  className="overflow-hidden rounded-xl border border-indigo-100 bg-indigo-50/30"
                >
                  <div className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <span className="text-sm font-bold text-indigo-950">{exam.source}</span>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${diffStyle}`}>
                        {exam.difficulty}
                      </span>
                    </div>

                    <MathText text={exam.question} className="text-sm text-slate-800" />

                    <div className="no-print pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenRealExams((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        {isOpen ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" />
                            收起真题答案与解析
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" />
                            查看真题答案与解析
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-2 border-t border-indigo-100 bg-white p-4 text-sm">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-indigo-700">
                        <CheckCircle2 className="h-4 w-4" />
                        参考答案：
                        <MathText inline text={exam.answer} className="text-indigo-950" />
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 text-slate-700">
                        <MathText text={exam.solution} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal Notes */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">我的复盘笔记</h3>
          <button
            type="button"
            onClick={handleSaveNotes}
            disabled={savingNotes}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {savingNotes ? '保存中...' : '保存笔记'}
          </button>
        </div>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="记录自己的易错点、老师补充的方法，或考前提醒..."
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
        />
      </section>

      {/* Image Lightbox */}
      {zoomImage && record.imageUrl && (
        <div
          onClick={() => setZoomImage(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <button
            type="button"
            onClick={() => setZoomImage(false)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={record.imageUrl}
            alt="原题放大图"
            className="max-h-[90vh] max-w-[95vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
