import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Camera,
  Download,
  GraduationCap,
  Layers,
  Settings,
  X,
} from 'lucide-react';
import {
  deleteMistake,
  exportBackup,
  fetchAIConfig,
  fetchMistakes,
  fetchStats,
} from './api';
import { AnalyticsView } from './components/AnalyticsView';
import { MistakeDetail } from './components/MistakeDetail';
import { MistakeList } from './components/MistakeList';
import { ReviewMode } from './components/ReviewMode';
import { SettingsModal } from './components/SettingsModal';
import { UploadModal } from './components/UploadModal';
import type { MistakeRecord, PublicAIConfig, StatsData } from './types';

type Tab = 'list' | 'review' | 'analytics';

export const App: React.FC = () => {
  const [tab, setTab] = useState<Tab>('list');
  const [items, setItems] = useState<MistakeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<MistakeRecord | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [aiConfig, setAiConfig] = useState<PublicAIConfig | null>(null);

  const [selectedSubject, setSelectedSubject] = useState('全部');
  const [selectedMastery, setSelectedMastery] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchMistakes({
        subject: selectedSubject,
        mastery: selectedMastery,
        q: searchQuery,
      });
      setItems(res.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载错题失败');
    } finally {
      setLoading(false);
    }
  }, [selectedSubject, selectedMastery, searchQuery, showToast]);

  const loadStats = useCallback(async () => {
    try {
      const s = await fetchStats();
      setStats(s);
    } catch {
      // ignore
    }
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      const c = await fetchAIConfig();
      setAiConfig(c);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    loadStats();
    loadConfig();
  }, [loadStats, loadConfig]);

  const handleCreated = (record: MistakeRecord, notice?: string) => {
    setItems((prev) => [record, ...prev]);
    setSelectedRecord(record);
    setTab('list');
    loadStats();
    showToast(notice || '错题已自动完成五维解析！');
  };

  const handleUpdated = (record: MistakeRecord, notice?: string) => {
    setItems((prev) => prev.map((it) => (it.id === record.id ? record : it)));
    setSelectedRecord((cur) => (cur?.id === record.id ? record : cur));
    loadStats();
    if (notice) showToast(notice);
  };

  const handleDeleted = async (id: string) => {
    try {
      await deleteMistake(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      setSelectedRecord(null);
      loadStats();
      showToast('已删除该错题');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setSelectedRecord(null);
              setTab('list');
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                错题智析
              </div>
              <div className="hidden text-[11px] text-slate-500 sm:block">
                Mac · Win · 手机通用 · AI 五维错题本
              </div>
            </div>
          </button>

          {/* Navigation Tabs */}
          <nav className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/70 p-1 md:flex">
            {[
              { id: 'list' as Tab, label: '错题本', icon: BookOpen },
              { id: 'review' as Tab, label: '刷题复习', icon: Layers },
              { id: 'analytics' as Tab, label: '薄弱分析', icon: BarChart3 },
            ].map((nav) => {
              const Icon = nav.icon;
              const active = tab === nav.id && !selectedRecord;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setSelectedRecord(null);
                    setTab(nav.id);
                    if (nav.id === 'analytics') loadStats();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportBackup()}
              title="导出 JSON 备份"
              className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              备份
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  aiConfig?.hasApiKey ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {aiConfig?.hasApiKey ? 'AI 已接入' : 'AI 设置'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 sm:text-sm"
            >
              <Camera className="h-4 w-4" />
              拍照传错题
            </button>
          </div>
        </div>

        {/* Mobile Bottom-style Tab Strip */}
        <div className="flex border-t border-slate-100 bg-white px-2 py-1 md:hidden">
          {[
            { id: 'list' as Tab, label: '错题本', icon: BookOpen },
            { id: 'review' as Tab, label: '刷题复习', icon: Layers },
            { id: 'analytics' as Tab, label: '薄弱分析', icon: BarChart3 },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = tab === nav.id && !selectedRecord;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  setSelectedRecord(null);
                  setTab(nav.id);
                  if (nav.id === 'analytics') loadStats();
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium ${
                  active ? 'bg-blue-50 text-blue-700' : 'text-slate-500'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {nav.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="no-print fixed right-4 bottom-4 z-50 flex max-w-md items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-xs text-white shadow-lg">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-5">
        {selectedRecord ? (
          <MistakeDetail
            record={selectedRecord}
            onBack={() => setSelectedRecord(null)}
            onUpdated={handleUpdated}
            onDeleted={handleDeleted}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : tab === 'review' ? (
          <ReviewMode
            items={items}
            onUpdated={handleUpdated}
            onExit={() => setTab('list')}
          />
        ) : tab === 'analytics' ? (
          <AnalyticsView
            stats={stats}
            onFilterBySubject={(subject) => {
              setSelectedSubject(subject);
              setTab('list');
            }}
            onStartReview={() => setTab('review')}
          />
        ) : (
          <MistakeList
            items={items}
            loading={loading}
            selectedSubject={selectedSubject}
            selectedMastery={selectedMastery}
            searchQuery={searchQuery}
            onSubjectChange={setSelectedSubject}
            onMasteryChange={setSelectedMastery}
            onSearchChange={setSearchQuery}
            onSelect={setSelectedRecord}
            onOpenUpload={() => setUploadOpen(true)}
          />
        )}
      </main>

      {/* Modals */}
      <UploadModal
        open={uploadOpen}
        hasApiKey={Boolean(aiConfig?.hasApiKey)}
        onClose={() => setUploadOpen(false)}
        onCreated={handleCreated}
        onOpenSettings={() => {
          setUploadOpen(false);
          setSettingsOpen(true);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        config={aiConfig}
        onClose={() => setSettingsOpen(false)}
        onSaved={(cfg) => {
          setAiConfig(cfg);
          showToast(cfg.hasApiKey ? `已保存 AI 配置（${cfg.model}）` : '已切回演示模式');
        }}
      />
    </div>
  );
};
