import React from 'react';
import { X } from 'lucide-react';

export type LegalDoc = 'privacy' | 'terms';

const UPDATED = '2026 年 12 月 5 日';

const DOCS: Record<LegalDoc, { title: string; sections: Array<[string, string]> }> = {
  privacy: {
    title: '隐私政策',
    sections: [
      [
        '我们收集哪些信息',
        '你主动上传的错题照片、题目文字、作答内容与笔记，以及复习记录。我们不要求注册账号，不收集姓名、手机号、通讯录或定位。上传的照片会在服务器上自动去除拍摄时间、GPS 定位等 EXIF 元数据。',
      ],
      [
        '信息如何使用',
        '错题内容仅用于生成错因分析、知识点诊断和同类练习题。AI 解析时，题目图片与文字会发送给本服务接入的第三方大模型服务商处理，我们不会将你的数据用于广告或出售给任何第三方。',
      ],
      [
        '信息存储与安全',
        '数据保存在本服务部署者的服务器上。访问需要口令，会话凭证以加密签名的 Cookie 保存，AI 密钥只存在于服务器端。服务器日志不记录 Cookie 或口令。',
      ],
      [
        '你的权利',
        '你可以随时在应用内删除任意错题（同时删除对应照片），也可以通过「备份」导出全部数据，或联系部署者删除全部数据。',
      ],
      [
        '未成年人保护',
        '本服务面向中小学生。未满 14 周岁的用户应在父母或其他监护人的同意和指导下使用。监护人可随时要求查阅、导出或删除孩子的数据。',
      ],
      ['政策更新', `本政策如有更新，会在应用内展示新版本。最近更新：${UPDATED}。`],
    ],
  },
  terms: {
    title: '用户协议',
    sections: [
      [
        '服务内容',
        '错题智析提供错题拍照收录、AI 五维解析、间隔复习与薄弱点统计等学习辅助功能。',
      ],
      [
        'AI 内容说明',
        'AI 生成的答案、解析与练习题可能存在错误，仅供学习参考，不能替代老师讲解或标准答案。请结合教材和老师意见判断。',
      ],
      [
        '使用规范',
        '请勿上传与学习无关、违法违规或侵犯他人权益的内容；请勿以自动化方式批量调用接口。为保障服务稳定，系统对 AI 解析次数设有频率和每日上限。',
      ],
      [
        '访问口令',
        '访问口令由部署者提供，请妥善保管，不要分享给他人。因口令泄露导致的数据问题由使用者自行承担。',
      ],
      [
        '免责声明',
        '因网络、第三方 AI 服务故障或不可抗力导致的服务中断，我们会尽力恢复，但不承担由此产生的间接损失。建议定期使用「备份」功能导出数据。',
      ],
      ['协议更新', `最近更新：${UPDATED}。继续使用即视为同意更新后的协议。`],
    ],
  },
};

export const LegalModal: React.FC<{ doc: LegalDoc | null; onClose: () => void }> = ({ doc, onClose }) => {
  if (!doc) return null;
  const { title, sections } = DOCS[doc];
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-slate-700">
          {sections.map(([heading, body]) => (
            <section key={heading}>
              <h3 className="mb-1 font-semibold text-slate-900">{heading}</h3>
              <p>{body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
