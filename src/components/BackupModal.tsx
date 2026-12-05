import React, { useRef, useState } from 'react';
import { Download, Loader2, Upload, X } from 'lucide-react';
import { exportBackup, importBackup } from '../api';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({ open, onClose, onImported }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    if (mode === 'replace' && !window.confirm('「覆盖恢复」会删除当前所有错题，再写入备份内容，确定继续吗？')) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { imported } = await importBackup(file, mode);
      onImported(imported);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入失败');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">数据备份与恢复</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-xs">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-800">导出备份</h3>
            <p className="text-slate-500">下载全部错题与解析为 JSON 文件（不含照片原图），建议定期备份。</p>
            <button
              type="button"
              onClick={() => exportBackup()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              下载备份
            </button>
          </section>

          <section className="space-y-2 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-800">从备份恢复</h3>
            <div className="flex gap-2">
              {(
                [
                  ['merge', '合并', '同 ID 的错题以备份为准，其余保留'],
                  ['replace', '覆盖', '清空现有错题后导入'],
                ] as const
              ).map(([value, label, desc]) => (
                <label
                  key={value}
                  className={`flex-1 cursor-pointer rounded-xl border p-2.5 ${
                    mode === value ? 'border-blue-500 bg-blue-50' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    value={value}
                    checked={mode === value}
                    onChange={() => setMode(value)}
                    className="sr-only"
                  />
                  <div className="font-semibold text-slate-800">{label}恢复</div>
                  <div className="mt-0.5 text-slate-500">{desc}</div>
                </label>
              ))}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              选择备份文件
            </button>
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {error}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
