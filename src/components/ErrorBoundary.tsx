import React from 'react';

interface State {
  error: Error | null;
}

/** 捕获渲染异常，避免整页白屏 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('页面渲染出错', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
          <h1 className="text-base font-bold text-slate-900">页面出了点问题</h1>
          <p className="mt-2 text-xs text-slate-500">你的错题数据保存在服务器上，不会丢失。刷新页面即可继续使用。</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            刷新页面
          </button>
        </div>
      </div>
    );
  }
}
