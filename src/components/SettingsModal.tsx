import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Settings, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react';
import { IS_STATIC_MODE, testAIConfig } from '../api';
import type { PublicAIConfig } from '../types';

interface SettingsModalProps {
  open: boolean;
  config: PublicAIConfig | null;
  onClose: () => void;
  onRefresh: () => void;
}

/** AI 服务状态面板。密钥由管理员在服务器环境变量中配置，前端不可见、不可改。 */
export const SettingsModal: React.FC<SettingsModalProps> = ({ open, config, onClose, onRefresh }) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setTestResult(null);
      onRefresh();
    }
  }, [open, onRefresh]);

  if (!open) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await testAIConfig());
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : '测试失败' });
    } finally {
      setTesting(false);
    }
  };

  const usage = config?.usage;
  const usagePct = usage && usage.dailyCap > 0 ? Math.min(100, Math.round((usage.calls / usage.dailyCap) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">AI 服务状态</h2>
              <p className="text-xs text-slate-500">密钥由管理员在服务器端配置</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">服务状态</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  config?.hasApiKey ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${config?.hasApiKey ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                {config?.hasApiKey ? '已接入' : IS_STATIC_MODE ? '在线演示版' : '未配置（演示模式）'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">服务商</span>
              <span className="font-medium text-slate-800">{config?.providerName || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">模型</span>
              <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono font-semibold text-blue-700">
                {config?.model || '—'}
              </span>
            </div>
            {usage && usage.dailyCap > 0 && (
              <div className="pt-1">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-slate-500">今日已用解析次数</span>
                  <span className="font-medium text-slate-800">
                    {usage.calls} / {usage.dailyCap}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${usagePct >= 90 ? 'bg-rose-500' : 'bg-blue-500'}`}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {IS_STATIC_MODE
                ? 'GitHub Pages 版：AI 密钥在部署时通过仓库 Secret（AI_API_KEY）注入。如需更换，修改该 Secret 后重新运行部署即可。'
                : '为保护密钥安全，AI 密钥只保存在服务器上，不会发送到浏览器。如需更换，请管理员修改服务器的 AI_API_KEY 环境变量后重启服务。'}
            </span>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              测试连通性
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              好的
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
