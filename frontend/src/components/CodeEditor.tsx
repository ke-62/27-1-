import { lazy, Suspense } from 'react';
import { Loading } from './ui';

const Monaco = lazy(() => import('@monaco-editor/react'));

export const C_TEMPLATE = `#include <stdio.h>

int main(void) {
    
    return 0;
}
`;

interface Props {
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  height?: number | string;
}

/** Monaco Editor 기반 C 코드 편집기. 무거운 편집기 번들은 필요할 때만 불러온다. */
export function CodeEditor({ value, onChange, readOnly, height = 360 }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-300" data-testid="code-editor">
      <Suspense fallback={<Loading label="편집기를 불러오는 중" />}>
        <Monaco
          height={height}
          defaultLanguage="c"
          language="c"
          theme="vs-dark"
          value={value}
          onChange={(v) => onChange?.(v ?? '')}
          options={{
            readOnly,
            minimap: { enabled: false },
            fontSize: 14,
            tabSize: 4,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            wordWrap: 'on',
          }}
        />
      </Suspense>
    </div>
  );
}
