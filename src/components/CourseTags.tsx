import type { RuleMessage } from '../rules';

const SHORT: Record<string, (m: RuleMessage) => string> = {
  R1: () => 'First-year course',
  R2: () => 'Business Engineering',
  R3: (m) => `Same title as ${m.codes?.join(', ')}`,
  R4: () => 'No outcomes published',
  R5: () => 'Runs in more than one period',
};

export function CourseTags({ messages }: { messages: RuleMessage[] }) {
  if (messages.length === 0) return null;
  return (
    <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
      {messages.map((m) => (
        <span key={m.id} className={m.level === 'warning' ? 'tag' : 'tag ok'}>
          {m.level === 'warning' ? 'Warning: ' : ''}
          {SHORT[m.id]?.(m) ?? m.text}
        </span>
      ))}
    </span>
  );
}
