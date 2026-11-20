// One disposable foreground socket/count owner. Socket events only reconcile authoritative HTTP data.
export interface InboxSocket {
  on: (event: string, handler: (payload?: unknown) => void) => unknown;
  off: (event: string, handler: (payload?: unknown) => void) => unknown;
  disconnect: () => unknown;
  connect: () => unknown;
  active?: boolean;
  connected?: boolean;
}
export function socketOrigin(base: string) {
  return new URL(base).origin;
}
export function usableSocketToken(
  token: string,
  account: string,
  now = Date.now(),
) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claim = JSON.parse(atob(part));
    return (
      claim.userId === account &&
      typeof claim.exp === "number" &&
      claim.exp * 1000 > now + 5000
    );
  } catch {
    return false;
  }
}
export function startInboxSync(options: {
  account: string;
  readToken: () => Promise<string | null>;
  refresh: () => Promise<unknown>;
  invalidate: () => void;
  connect: (token: string) => InboxSocket;
  interval?: (tick: () => void) => () => void;
}) {
  let alive = true,
    running = false,
    socket: InboxSocket | null = null,
    token = "",
    failedToken = "";
  const arrival = () => {
    if (alive) options.invalidate();
  };
  const error = (value?: unknown) => {
    const message = String((value as { message?: string })?.message || "");
    if (/auth|token|expired/i.test(message)) {
      failedToken = token;
      socket?.disconnect();
      if (alive) {
        options.invalidate();
        void tick();
      }
    }
  };
  const drop = () => {
    if (socket) {
      socket.off("connect", arrival);
      socket.off("new-notification", arrival);
      socket.off("connect_error", error);
      socket.disconnect();
      socket = null;
    }
  };
  const tick = async () => {
    if (!alive || running) return;
    running = true;
    try {
      try {
        await options.refresh();
      } catch {
        /* HTTP fallback remains independently usable. */
      }
      if (!alive) return;
      const fresh = await options.readToken();
      if (!alive) return;
      if (!fresh || !usableSocketToken(fresh, options.account)) {
        drop();
        return;
      }
      if (fresh === failedToken) return;
      if (fresh !== token || !socket) {
        drop();
        token = fresh;
        socket = options.connect(fresh);
        socket.on("connect", arrival);
        socket.on("new-notification", arrival);
        socket.on("connect_error", error);
      } else if (!socket.active && !socket.connected) socket.connect();
    } catch {
      /* Reconcile on the next foreground interval, without a competing auth refresh loop. */
    } finally {
      running = false;
    }
  };
  const stopClock = options.interval
    ? options.interval(() => {
        void tick();
      })
    : (() => {
        const timer = setInterval(() => {
          void tick();
        }, 60000);
        return () => clearInterval(timer);
      })();
  void tick();
  return () => {
    alive = false;
    stopClock();
    drop();
  };
}
