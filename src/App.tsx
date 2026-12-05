import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Camera,
  Download,
  GraduationCap,
  Layers,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import {
  deleteMistake,
  fetchAIConfig,
  fetchAuthStatus,
  fetchMistakes,
  fetchStats,
  IS_STATIC_MODE,
  logout,
  UNAUTHORIZED_EVENT,
} from './api';
import { BackupModal } from './components/BackupModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LegalModal, type LegalDoc } from './components/LegalModal';
import { LoginPage } from './components/LoginPage';
import { AnalyticsView } from './components/AnalyticsView';
import { MistakeDetail } from './components/MistakeDetail';
import { MistakeList } from './components/MistakeList';
import { ReviewMode } from './components/ReviewMode';
import { SettingsModal } from './components/SettingsModal';
import { UploadModal } from './components/UploadModal';
import type { MistakeRecord, PublicAIConfig, StatsData } from './types';

type Tab = 'list' | 'review' | 'analytics';
type AuthState = 'checking' | 'login' | 'ready';

const PAGE_SIZE = 30;

export const App: React.FC = () => {
  const [auth, setAuth] = useState<AuthState>('checking');
  const [authEnabled, setAuthEnabled] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);

  useEffect(() => {
    fetchAuthStatus()
      .then((s) => {
        setAuthEnabled(s.authEnabled);
        setAuth(s.authenticated ? 'ready' : 'login');
      })
      .catch(() => setAuth('ready')); // 网络异常时进入主界面，由具体请求展示错误
    const onUnauthorized = () => setAuth('login');
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  return (
    <ErrorBoundary>
      {auth === 'checking' ? (
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">加载中…</div>
      ) : auth === 'login' ? (
        <LoginPage onSuccess={() => setAuth('ready')} onOpenLegal={setLegalDoc} />
      ) : (
        <MainApp
          authEnabled={authEnabled}
          onLoggedOut={() => setAuth('login')}
          onOpenLegal={setLegalDoc}
        />
      )}
      <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
    </ErrorBoundary>
  );
};

const MainApp: React.FC<{
  authEnabled: boolean;
  onLoggedOut: () => void;
  onOpenLegal: (doc: LegalDoc) => void;
}> = ({ authEnabled, onLoggedOut, onOpenLegal }) => {
  const [tab, setTab] = useState<Tab>('list');
  const [items, setItems] = useState<MistakeRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reviewItems, setReviewItems] = useState<MistakeRecord[] | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<MistakeRecord | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [aiConfig, setAiConfig] = useState<PublicAIConfig | null>(null);

  const [selectedSubject, setSelectedSubject] = useState('全部');
  const [selectedMastery, setSelectedMastery] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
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
        limit: PAGE_SIZE,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载错题失败');
    } finally {
      setLoading(false);
    }
  }, [selectedSubject, selectedMastery, searchQuery, showToast]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await fetchMistakes({
        subject: selectedSubject,
        mastery: selectedMastery,
        q: searchQuery,
        limit: PAGE_SIZE,
        offset: items.length,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...res.items.filter((m) => !seen.has(m.id))];
      });
      setTotal(res.total);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoadingMore(false);
    }
  };

  // 复习队列独立于列表筛选/分页：优先取未掌握的错题
  const loadReview = useCallback(async () => {
    setReviewItems(null);
    try {
      const [todo, reviewing] = await Promise.all([
        fetchMistakes({ mastery: 'todo', limit: 200 }),
        fetchMistakes({ mastery: 'reviewing', limit: 200 }),
      ]);
      const queue = [...todo.items, ...reviewing.items];
      setReviewItems(queue.length > 0 ? queue : (await fetchMistakes({ limit: 200 })).items);
    } catch (err) {
      setReviewItems([]);
      showToast(err instanceof Error ? err.message : '加载复习题失败');
    }
  }, [showToast]);

  const openTab = (next: Tab) => {
    setSelectedRecord(null);
    setTab(next);
    if (next === 'analytics') loadStats();
    if (next === 'review') loadReview();
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      onLoggedOut();
    }
  };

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
    setTotal((t) => t + 1);
    setSelectedRecord(record);
    setTab('list');
    loadStats();
    showToast(notice || '错题已自动完成五维解析！');
  };

  const handleUpdated = (record: MistakeRecord, notice?: string) => {
    setItems((prev) => prev.map((it) => (it.id === record.id ? record : it)));
    setReviewItems((prev) => prev?.map((it) => (it.id === record.id ? record : it)) ?? prev);
    setSelectedRecord((cur) => (cur?.id === record.id ? record : cur));
    loadStats();
    if (notice) showToast(notice);
  };

  const handleDeleted = async (id: string) => {
    try {
      await deleteMistake(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      setTotal((t) => Math.max(0, t - 1));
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
                  onClick={() => openTab(nav.id)}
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
              onClick={() => setBackupOpen(true)}
              title="备份与恢复"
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
                {aiConfig?.hasApiKey ? 'AI 已接入' : IS_STATIC_MODE ? '演示版' : 'AI 状态'}
              </span>
            </button>

            {authEnabled && (
              <button
                type="button"
                onClick={handleLogout}
                title="退出登录"
                aria-label="退出登录"
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}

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
                onClick={() => openTab(nav.id)}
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
          reviewItems === null ? (
            <div className="py-16 text-center text-sm text-slate-400">正在准备复习题…</div>
          ) : (
            <ReviewMode items={reviewItems} onUpdated={handleUpdated} onExit={() => openTab('list')} />
          )
        ) : tab === 'analytics' ? (
          <AnalyticsView
            stats={stats}
            onFilterBySubject={(subject) => {
              setSelectedSubject(subject);
              setTab('list');
            }}
            onStartReview={() => openTab('review')}
          />
        ) : (
          <MistakeList
            items={items}
            total={total}
            loading={loading}
            loadingMore={loadingMore}
            onLoadMore={loadMore}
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
        onRefresh={loadConfig}
      />

      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        onImported={(count) => {
          showToast(`已恢复 ${count} 道错题`);
          loadList();
          loadStats();
        }}
      />

      <footer className="no-print mx-auto max-w-6xl px-4 pb-8 text-center text-[11px] text-slate-400">
        AI 解析仅供学习参考 ·{' '}
        <button type="button" onClick={() => onOpenLegal('terms')} className="hover:text-slate-600">
          用户协议
        </button>{' '}
        ·{' '}
        <button type="button" onClick={() => onOpenLegal('privacy')} className="hover:text-slate-600">
          隐私政策
        </button>
      </footer>
    </div>
  );
};
