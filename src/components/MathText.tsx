import React from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

function renderInlineFormatting(segment: string, keyPrefix: string): React.ReactNode[] {
  const parts = segment.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-indigo-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function renderMathLine(line: string, lineIdx: number): React.ReactNode {
  const tokenRegex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\\])+\$)/g;
  const parts = line.split(tokenRegex);

  return (
    <React.Fragment key={`line-${lineIdx}`}>
      {parts.map((part, idx) => {
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          const expr = part.slice(2, -2).trim();
          try {
            const html = katex.renderToString(expr, { displayMode: true, throwOnError: false });
            return <span key={`dm-${lineIdx}-${idx}`} dangerouslySetInnerHTML={{ __html: html }} />;
          } catch {
            return <span key={`dm-${lineIdx}-${idx}`}>{part}</span>;
          }
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const expr = part.slice(1, -1).trim();
          try {
            const html = katex.renderToString(expr, { displayMode: false, throwOnError: false });
            return (
              <span
                key={`im-${lineIdx}-${idx}`}
                className="inline-block align-baseline"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <span key={`im-${lineIdx}-${idx}`}>{part}</span>;
          }
        }
        return <React.Fragment key={`tx-${lineIdx}-${idx}`}>{renderInlineFormatting(part, `${lineIdx}-${idx}`)}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {lines.map((line, i) => (
        <p key={i} className="whitespace-pre-wrap break-words">
          {renderMathLine(line, i)}
        </p>
      ))}
    </div>
  );
};
