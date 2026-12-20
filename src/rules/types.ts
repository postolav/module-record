export type Level = 'error' | 'warning' | 'info';

export interface RuleMessage {
  id: string;
  level: Level;
  text: string;
  /** Where the rule or fact comes from, shown with every message. */
  source: string;
  codes?: string[];
  period?: number;
}
