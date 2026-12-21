import type { Verdict } from '@/api/types';
import { Badge } from './ui';
import { VERDICT_LABEL } from '@/lib/labels';


const TONE: Record<Verdict, 'gray' | 'green' | 'red' | 'yellow' | 'blue'> = {
  PENDING: 'gray',
  JUDGING: 'blue',
  ACCEPTED: 'green',
  WRONG_ANSWER: 'red',
  COMPILE_ERROR: 'yellow',
  RUNTIME_ERROR: 'red',
  TIME_LIMIT_EXCEEDED: 'yellow',
  MEMORY_LIMIT_EXCEEDED: 'yellow',
  OUTPUT_LIMIT_EXCEEDED: 'yellow',
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <Badge tone={TONE[verdict]}>{VERDICT_LABEL[verdict]}</Badge>;
}
