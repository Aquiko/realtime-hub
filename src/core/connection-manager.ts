const OPEN = 1

export interface ClientMessage {
  type: string
  data: unknown
}

/** Minimal structural type so we don't couple to `ws` here. */
export interface SocketLike {
  readonly readyState: number
  send(data: string): void
  close(): void
}

/**
 * Tracks live WebSocket connections per user (presence) and fans messages out.
 */
export class ConnectionManager {
  private readonly connections = new Map<string, Set<SocketLike>>()

  add(userId: string, socket: SocketLike): void {
    let set = this.connections.get(userId)
    if (!set) {
      set = new Set()
      this.connections.set(userId, set)
    }
    set.add(socket)
  }

  remove(userId: string, socket: SocketLike): void {
    const set = this.connections.get(userId)
    if (!set) return
    set.delete(socket)
    if (set.size === 0) this.connections.delete(userId)
  }

  /** Pushes a message to every live socket for the user; returns the number delivered. */
  pushToUser(userId: string, message: ClientMessage): number {
    const set = this.connections.get(userId)
    if (!set) return 0

    let delivered = 0
    for (const socket of [...set]) {
      if (socket.readyState !== OPEN) {
        set.delete(socket)
        continue
      }
      try {
        socket.send(JSON.stringify(message))
        delivered++
      } catch {
        set.delete(socket)
      }
    }
    if (set.size === 0) this.connections.delete(userId)
    return delivered
  }

  onlineCount(userId: string): number {
    return this.connections.get(userId)?.size ?? 0
  }

  presence(): Array<{ userId: string; connections: number }> {
    return [...this.connections.entries()].map(([userId, set]) => ({
      userId,
      connections: set.size,
    }))
  }
}
