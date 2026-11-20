// Only schedule mounting work, never wait for a sibling chart's API/layout readiness.
// One idle task at a time keeps cached heavy regions out of the shell's first commit.
export function createReportMountQueue(
  schedule: (work: () => void) => () => void,
) {
  const queue: { work: () => void; cancelled: boolean }[] = [];
  let cancelScheduled: (() => void) | undefined;
  const pump = () => {
    if (cancelScheduled || !queue.length) return;
    cancelScheduled = schedule(() => {
      cancelScheduled = undefined;
      const next = queue.shift();
      if (next && !next.cancelled) next.work();
      pump();
    });
  };
  return (work: () => void) => {
    const task = { work, cancelled: false };
    queue.push(task);
    pump();
    return () => {
      task.cancelled = true;
      const index = queue.indexOf(task);
      if (index >= 0) queue.splice(index, 1);
      if (!queue.length) {
        cancelScheduled?.();
        cancelScheduled = undefined;
      }
    };
  };
}
export const enqueueReportMount = createReportMountQueue((work) => {
  // A bounded scheduler deadline is not a minimum skeleton display time.
  const id = requestIdleCallback(work, { timeout: 200 });
  return () => cancelIdleCallback(id);
});
