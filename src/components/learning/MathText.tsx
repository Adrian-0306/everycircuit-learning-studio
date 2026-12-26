import { useMemo } from 'react';
import katex from 'katex';

interface MathSegment {
  kind: 'text' | 'inline' | 'display';
  content: string;
}

/**
 * Splits a mixed prose/LaTeX string into text, inline ($...$), and display ($$...$$) segments.
 * Preserves escaped dollar signs (\$).
 */
function parseMathSegments(input: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let i = 0;
  let textStart = 0;

  const flushText = (end: number) => {
    if (end > textStart) {
      segments.push({ kind: 'text', content: input.slice(textStart, end) });
    }
  };

  while (i < input.length) {
    if (input[i] === '\\' && input[i + 1] === '$') {
      flushText(i);
      segments.push({ kind: 'text', content: '$' });
      i += 2;
      textStart = i;
      continue;
    }

    // Display math: $$...$$
    if (input[i] === '$' && input[i + 1] === '$') {
      const close = input.indexOf('$$', i + 2);
      if (close !== -1) {
        flushText(i);
        segments.push({ kind: 'display', content: input.slice(i + 2, close).trim() });
        i = close + 2;
        textStart = i;
        continue;
      }
    }

    // Display math: \[...\]
    if (input[i] === '\\' && input[i + 1] === '[') {
      const close = input.indexOf('\\]', i + 2);
      if (close !== -1) {
        flushText(i);
        segments.push({ kind: 'display', content: input.slice(i + 2, close).trim() });
        i = close + 2;
        textStart = i;
        continue;
      }
    }

    // Inline math: $...$
    if (input[i] === '$') {
      let close = i + 1;
      let found = -1;
      while (close < input.length) {
        if (input[close] === '\\' && input[close + 1] === '$') {
          close += 2;
          continue;
        }
        if (input[close] === '$') {
          found = close;
          break;
        }
        // Don't cross blank lines inside inline math
        if (input[close] === '\n' && input[close + 1] === '\n') {
          break;
        }
        close += 1;
      }
      if (found > i + 1) {
        flushText(i);
        segments.push({ kind: 'inline', content: input.slice(i + 1, found).trim() });
        i = found + 1;
        textStart = i;
        continue;
      }
    }

    // Inline math: \(...\)
    if (input[i] === '\\' && input[i + 1] === '(') {
      const close = input.indexOf('\\)', i + 2);
      if (close !== -1) {
        flushText(i);
        segments.push({ kind: 'inline', content: input.slice(i + 2, close).trim() });
        i = close + 2;
        textStart = i;
        continue;
      }
    }

    i += 1;
  }

  flushText(input.length);
  return segments;
}

function renderBoldAndCode(text: string, keyPrefix: string) {
  // Handle simple **bold** and `code` spans cleanly without HTML injection
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-ink-primary">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[0.88em] text-sky-700 dark:text-cyan-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{tok}</span>;
  });
}

export interface MathTextProps {
  text: string;
  className?: string;
  block?: boolean;
  /** Optional direct LaTeX string rendered purely in display mode */
  latex?: string;
  displayMode?: boolean;
}

/**
 * Safely renders mixed prose with inline `$...$` and display `$$...$$` LaTeX using KaTeX.
 * Never throws on malformed LaTeX (`throwOnError: false`).
 */
export function MathText({
  text,
  className = '',
  block = false,
  latex,
  displayMode = false,
}: MathTextProps) {
  const renderedLatex = useMemo(() => {
    if (latex === undefined) return null;
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  const segments = useMemo(() => (latex !== undefined ? [] : parseMathSegments(text)), [text, latex]);

  if (renderedLatex !== null) {
    return displayMode ? (
      <div
        className={`katex-wrapper overflow-x-auto ${className}`}
        dangerouslySetInnerHTML={{ __html: renderedLatex }}
      />
    ) : (
      <span
        className={`katex-wrapper ${className}`}
        dangerouslySetInnerHTML={{ __html: renderedLatex }}
      />
    );
  }

  const content = segments.map((seg, idx) => {
    if (seg.kind === 'display') {
      const html = katex.renderToString(seg.content, {
        displayMode: true,
        throwOnError: false,
        strict: false,
        trust: false,
      });
      return (
        <span
          key={idx}
          className="my-2 block overflow-x-auto rounded-lg border border-line-subtle bg-surface-elevated/60 px-3 py-2 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    if (seg.kind === 'inline') {
      const html = katex.renderToString(seg.content, {
        displayMode: false,
        throwOnError: false,
        strict: false,
        trust: false,
      });
      return (
        <span
          key={idx}
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    // Preserve explicit line breaks inside prose
    const lines = seg.content.split('\n');
    if (lines.length === 1) {
      return <span key={idx}>{renderBoldAndCode(seg.content, `s-${idx}`)}</span>;
    }
    return (
      <span key={idx}>
        {lines.map((line, li) => (
          <span key={li}>
            {li > 0 && <br />}
            {renderBoldAndCode(line, `s-${idx}-${li}`)}
          </span>
        ))}
      </span>
    );
  });

  if (block) {
    return <div className={className}>{content}</div>;
  }
  return <span className={className}>{content}</span>;
}
