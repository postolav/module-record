import Link from 'next/link';
import type { RuleMessage } from '../rules';
import s from './RuleMessages.module.css';

const LABEL = { error: 'Error', warning: 'Warning', info: 'Note' } as const;

export function RuleMessages({ messages }: { messages: RuleMessage[] }) {
  if (messages.length === 0) return <p className="mute">No messages from the checks.</p>;
  return (
    <ul className={s.list}>
      {messages.map((m, i) => (
        <li key={`${m.id}-${m.period ?? ''}-${m.codes?.join('') ?? ''}-${i}`} className={`${s.item} ${s[m.level]}`}>
          <span className={s.badge}>{LABEL[m.level]}</span>
          <div>
            <p className={s.text}>{m.text}</p>
            {m.id === 'R8' && (
              <p className={s.text}>
                <Link href="/setup/">Change the exchange year in Set up</Link>, or choose courses in a period that is still open.
              </p>
            )}
            <p className={s.source}>Source: {m.source} · rule {m.id}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
