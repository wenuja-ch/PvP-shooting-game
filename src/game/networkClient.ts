import type {
  ClientToServerMessage,
  ServerToClientMessage,
} from '../shared/protocol';

export interface NetworkCallbacks {
  onMessage: (msg: ServerToClientMessage) => void;
  onStatusChange: (connected: boolean, error?: string) => void;
}

export class NetworkClient {
  private ws: WebSocket | null = null;
  private readonly callbacks: NetworkCallbacks;
  private pendingMessages: ClientToServerMessage[] = [];
  private closedManually = false;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.closedManually = false;
    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onStatusChange(true);
      while (this.pendingMessages.length > 0 && ws.readyState === WebSocket.OPEN) {
        const next = this.pendingMessages.shift();
        if (next) ws.send(JSON.stringify(next));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerToClientMessage;
        this.callbacks.onMessage(msg);
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onerror = () => {
      if (!this.closedManually) {
        this.callbacks.onStatusChange(false, 'Unable to reach multiplayer server.');
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      if (!this.closedManually) {
        this.callbacks.onStatusChange(false, 'Disconnected from room.');
      }
    };
  }

  public send(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.connect();
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      // Queue room creation/join messages until socket opens; drop high-frequency move updates
      if (msg.type !== 'player:move') {
        this.pendingMessages.push(msg);
      }
    }
  }

  public disconnect(): void {
    this.closedManually = true;
    this.pendingMessages = [];
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'room:leave' }));
        }
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.callbacks.onStatusChange(false);
  }
}
