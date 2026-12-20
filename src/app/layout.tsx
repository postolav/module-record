import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { PlanProvider } from '../state/PlanProvider';
import { RecordsProvider } from '../state/RecordsProvider';
import { Shell } from '../components/Shell';

export const metadata: Metadata = {
  title: 'Module Record: plan a Maastricht exchange',
  description:
    'A dated, sourced planning tool for Trinity Business students drafting a Learning Agreement for Maastricht University SBE. Independent student project.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PlanProvider>
          <RecordsProvider>
            <Shell>{children}</Shell>
          </RecordsProvider>
        </PlanProvider>
      </body>
    </html>
  );
}
