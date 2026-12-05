import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ClipboardPaste,
  Loader2,
  RotateCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { analyzeMistake } from '../api';
import { SUBJECTS, type MistakeRecord, type Subject } from '../types';

interface UploadModalProps {
  open: boolean;
  hasApiKey: boolean;
  onClose: () => void;
  onCreated: (record: MistakeRecord, notice?: string) => void;
  onOpenSettings: () => void;
}

const GRADES = ['小学', '初一', '初二', '初三', '高一', '高二', '高三', '大学/其他'];

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  hasApiKey,
  onClose,
  onCreated,
  onOpenSettings,
}) => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [subject, setSubject] = useState<Subject>('数学');
  const [grade, setGrade] = useState('初三');
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const file = new File([blob], `paste-${Date.now()}.png`, { type: blob.type });
            selectFile(file);
            e.preventDefault();
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
      stopCamera();
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('请选择图片文件（PNG / JPG / WEBP）');
      return;
    }
    setError(null);
    setImageFile(file);
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
    stopCamera();
  };

  const clearImage = () => {
    setImageFile(null);
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  };

  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(navigator.userAgent);

  useEffect(() => {
    if (!cameraOpen || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.muted = true;
    video.srcObject = streamRef.current;

    const tryPlay = () => {
      video.play().catch(() => {
        setCameraError('浏览器阻止了实时画面播放，请点击下方「改用系统相机」。');
      });
    };

    if (video.readyState >= 1) {
      tryPlay();
    } else {
      video.onloadedmetadata = tryPlay;
    }

    return () => {
      video.onloadedmetadata = null;
      video.srcObject = null;
    };
  }, [cameraOpen]);

  const startWebCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      mobileCameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setCameraError('无法打开网页摄像头，已为你切换系统相机/相册。');
      mobileCameraInputRef.current?.click();
    }
  };

  const startCamera = () => {
    if (isMobile) {
      mobileCameraInputRef.current?.click();
      return;
    }
    void startWebCamera();
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('摄像头画面尚未就绪，可稍等 1 秒重试或点击「改用系统相机」。');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        selectFile(file);
      },
      'image/jpeg',
      0.92
    );
  };

  const rotateImage = () => {
    if (!previewUrl || !imageFile) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const rotated = new File([blob], imageFile.name, { type: 'image/jpeg' });
          selectFile(rotated);
        },
        'image/jpeg',
        0.92
      );
    };
    img.src = previewUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageFile && !questionText.trim()) {
      setError('请先拍照/上传错题图片，或者直接输入题目文字');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await analyzeMistake({
        image: imageFile,
        questionText: questionText.trim(),
        studentAnswer: studentAnswer.trim(),
        subject,
        grade,
        notes: notes.trim(),
      });
      clearImage();
      setQuestionText('');
      setStudentAnswer('');
      setNotes('');
      onCreated(res.record, res.notice);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '分析失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">拍照 / 上传错题</h2>
              <p className="text-xs text-slate-500">
                支持摄像头拍照、拖拽传图，或直接 Ctrl+V / ⌘+V 粘贴截屏
              </p>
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

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!hasApiKey && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <span>
                当前未配置视觉 AI 密钥，上传后将以<strong>演示模式</strong>生成解析模板。
              </span>
              <button
                type="button"
                onClick={onOpenSettings}
                className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 font-medium text-white hover:bg-amber-700"
              >
                去配置 AI
              </button>
            </div>
          )}

          {/* Camera / Image Dropzone */}
          {cameraOpen ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted
                className="max-h-72 w-full object-contain"
              />
              <div className="flex flex-wrap items-center justify-center gap-2.5 bg-slate-900 px-4 py-3">
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Camera className="h-4 w-4" />
                  拍摄错题
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    mobileCameraInputRef.current?.click();
                  }}
                  className="rounded-full bg-slate-700 px-4 py-2 text-xs text-slate-100 hover:bg-slate-600"
                >
                  改用系统相机
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-full bg-slate-800 px-4 py-2 text-xs text-slate-300 hover:bg-slate-700"
                >
                  取消
                </button>
              </div>
            </div>
          ) : previewUrl ? (
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <img
                src={previewUrl}
                alt="错题预览"
                className="mx-auto max-h-64 w-full object-contain"
              />
              <div className="flex items-center justify-between border-t border-slate-200 bg-white px-3 py-2 text-xs">
                <span className="truncate text-slate-500">{imageFile?.name}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={rotateImage}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    旋转 90°
                  </button>
                  <button
                    type="button"
                    onClick={clearImage}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    移除
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const f = e.dataTransfer.files?.[0];
                if (f) selectFile(f);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition ${
                dragActive
                  ? 'border-blue-500 bg-blue-50/70'
                  : 'border-slate-200 bg-slate-50/60 hover:border-blue-300'
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-blue-700"
                >
                  <Camera className="h-4 w-4" />
                  拍照录题
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4" />
                  选择图片
                </button>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <ClipboardPaste className="h-3.5 w-3.5 text-slate-400" />
                也可直接拖拽图片到此处，或按 Ctrl+V / ⌘+V 粘贴截屏
              </p>
              {cameraError && <p className="mt-2 text-xs text-amber-600">{cameraError}</p>}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) selectFile(f);
              e.target.value = '';
            }}
          />
          <input
            ref={mobileCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) selectFile(f);
              e.target.value = '';
            }}
          />

          {/* Subject & Grade */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">学科</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as Subject)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">学段 / 年级</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Text / Wrong Answer */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              题目文字（拍照可留空，AI 会自动识图；也可直接粘贴文字题）
            </label>
            <textarea
              rows={2}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="例如：已知关于 x 的方程 (k-1)x^2 - 2x + 1 = 0 有两个不相等的实数根，求 k 的取值范围..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              我的错误答案 / 当时的思路（选填，填写后 AI 诊断错因更精准）
            </label>
            <textarea
              rows={2}
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              placeholder="例如：我只算了判别式 Δ > 0 得出 k < 2，忘了考虑二次项系数..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">来源 / 备注（选填）</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：期中考试第 15 题 / 每日一练"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AI 正在五维深度解析...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  开始自动解析错题
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
