import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Lock, Settings, Sparkles, X, XCircle } from 'lucide-react';
import { saveAIConfig, testAIConfig } from '../api';
import type { PublicAIConfig } from '../types';

interface SettingsModalProps {
  open: boolean;
  config: PublicAIConfig | null;
  onClose: () => void;
  onSaved: (cfg: PublicAIConfig) => void;
}

const FIXED_BASE_URL = 'https://zero.cat/v1';
const FIXED_MODEL = 'gpt-6.1-sol';
const FIXED_PROVIDER = 'ZeroCat (gpt-6.1-sol)';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  onClose,
  onSaved,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setApiKey('');
      setTestResult(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveAIConfig({
        providerName: FIXED_PROVIDER,
        baseUrl: FIXED_BASE_URL,
        model: FIXED_MODEL,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      });
      onSaved(saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    try {
      const saved = await saveAIConfig({
        providerName: FIXED_PROVIDER,
        baseUrl: FIXED_BASE_URL,
        model: FIXED_MODEL,
        clearApiKey: true,
      });
      setApiKey('');
      onSaved(saved);
      setTestResult({ ok: true, message: '已清除本地保存的 API Key。' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAIConfig({
        baseUrl: FIXED_BASE_URL,
        model: FIXED_MODEL,
        apiKey: apiKey.trim() || undefined,
      });
      setTestResult(res);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '测试失败',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">AI 模型配置</h2>
              <p className="text-xs text-slate-500">已固定使用 gpt-6.1-sol</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">固定接口</span>
              <span className="inline-flex items-center gap-1 font-mono font-medium text-slate-800">
                <Lock className="h-3 w-3 text-slate-400" />
                {FIXED_BASE_URL}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">固定模型</span>
              <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono font-semibold text-blue-700">
                {FIXED_MODEL}
              </span>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600">API Key</label>
              {config?.hasApiKey && (
                <span className="text-[11px] font-medium text-emerald-600">
                  已生效 ({config.apiKeyPreview})
                </span>
              )}
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                config?.hasApiKey
                  ? '密钥已生效，无需重复填写（如需替换可在此输入）'
                  : '请输入 API Key（仅保存在当前浏览器本地）'
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
            />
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                测试连通性
              </button>
              {config?.hasApiKey && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="rounded-xl px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
                >
                  清除本地密钥
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                关闭
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
