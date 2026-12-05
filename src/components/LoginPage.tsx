import React, { useState } from 'react';
import { GraduationCap, KeyRound, Loader2 } from 'lucide-react';
import { login } from '../api';

interface LoginPageProps {
  onSuccess: () => void;
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onOpenLegal }) => {
  const [code, setCode] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    if (!agreed) {
      setError('请先阅读并同意《用户协议》和《隐私政策》');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(code.trim());
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">错题智析</h1>
          <p className="text-xs text-slate-500">请输入访问口令进入你的错题本</p>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">访问口令</span>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-500">
            <KeyRound className="h-4 w-4 text-slate-400" />
            <input
              type="password"
              autoFocus
              autoComplete="current-password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="由管理员提供"
              className="w-full py-2.5 text-sm text-slate-800 focus:outline-none"
            />
          </div>
        </label>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !code.trim()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          进入错题本
        </button>

        <label className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            我已阅读并同意
            <button type="button" onClick={() => onOpenLegal('terms')} className="text-blue-600 hover:underline">
              《用户协议》
            </button>
            和
            <button type="button" onClick={() => onOpenLegal('privacy')} className="text-blue-600 hover:underline">
              《隐私政策》
            </button>
            ，未满 14 周岁请在监护人陪同下使用。
          </span>
        </label>
      </form>
    </div>
  );
};
