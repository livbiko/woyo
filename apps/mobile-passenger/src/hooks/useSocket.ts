import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import { API_URL, renewSession } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function useSocket() {
  const { token } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let refusals = 0;
    let closed = false;

    const s = io(API_URL, {
      // Read at each connection: the API client renews the stored token, not the one in context.
      auth: (send) => {
        SecureStore.getItemAsync('token').then((stored) => send({ token: stored ?? token }), () => send({ token }));
      },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,  // never give up on flaky connections
      reconnectionDelay: 1000,         // start retrying after 1s
      reconnectionDelayMax: 30000,     // cap backoff at 30s
      timeout: 10000,                  // detect failed connection attempt in 10s
      pingInterval: 10000,             // heartbeat every 10s
      pingTimeout: 25000,              // mark disconnected if no pong in 25s
    });

    s.on('connect',       () => { refusals = 0; setConnected(true); });
    s.on('disconnect',    () => setConnected(false));
    s.on('connect_error', () => {
      setConnected(false);
      // Network failures are retried by socket.io. A refusal by the server is not: the access
      // token has usually expired, so renew it and connect again, waiting longer each time.
      if (s.active || closed) return;
      clearTimeout(retry);
      retry = setTimeout(async () => {
        await renewSession().catch(() => {});
        if (!closed) s.connect();
      }, Math.min(1000 * 2 ** refusals++, 30000));
    });

    socketRef.current = s;
    setSocket(s);

    return () => {
      closed = true;
      clearTimeout(retry);
      s.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
    };
  }, [token]);

  return { socketRef, socket, connected };
}
