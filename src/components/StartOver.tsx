'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { usePlan } from '../state/PlanProvider';
import { ConfirmDialog } from './ConfirmDialog';

export function StartOver() {
  const { dispatch } = usePlan();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Clear only once the Start page is showing. Clearing while a later screen is still mounted
  // would let that screen's guard redirect to Set up before the navigation finishes.
  useEffect(() => {
    if (clearing && pathname === '/') {
      dispatch({ type: 'reset' });
      setClearing(false);
    }
  }, [clearing, pathname, dispatch]);

  return (
    <>
      <button type="button" className="btn quiet small" onClick={() => setOpen(true)}>Start over</button>
      <ConfirmDialog
        open={open}
        title="Start over?"
        confirmLabel="Yes, clear my plan"
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          if (pathname === '/') {
            dispatch({ type: 'reset' });
          } else {
            setClearing(true);
            router.push('/');
          }
        }}
      >
        <p>This clears the modules and courses you picked from this browser. Records you added on Contribute stay. It cannot be undone.</p>
      </ConfirmDialog>
    </>
  );
}
