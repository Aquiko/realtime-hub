import { describe, expect, it } from 'vitest'
import { ConnectionManager } from '../src/core/connection-manager.js'
import { stubSocket } from './helpers.js'

describe('ConnectionManager', () => {
  it('tracks presence and fans messages out to every socket', () => {
    const cm = new ConnectionManager()
    const s1 = stubSocket()
    const s2 = stubSocket()
    cm.add('u1', s1)
    cm.add('u1', s2)

    expect(cm.onlineCount('u1')).toBe(2)
    const delivered = cm.pushToUser('u1', { type: 'test', data: 1 })
    expect(delivered).toBe(2)
    expect(s1.sent).toHaveLength(1)
    expect(s2.sent).toHaveLength(1)
    expect(JSON.parse(s1.sent[0]!).type).toBe('test')
  })

  it('drops closed sockets and does not count them as delivered', () => {
    const cm = new ConnectionManager()
    const s = stubSocket()
    s.readyState = 3 // CLOSED
    cm.add('u1', s)

    expect(cm.pushToUser('u1', { type: 'test', data: 1 })).toBe(0)
    expect(cm.onlineCount('u1')).toBe(0)
  })

  it('remove() clears a single connection', () => {
    const cm = new ConnectionManager()
    const s = stubSocket()
    cm.add('u1', s)
    cm.remove('u1', s)
    expect(cm.onlineCount('u1')).toBe(0)
  })

  it('presence() lists users by connection count', () => {
    const cm = new ConnectionManager()
    cm.add('u1', stubSocket())
    cm.add('u1', stubSocket())
    cm.add('u2', stubSocket())
    expect(cm.presence()).toEqual([
      { userId: 'u1', connections: 2 },
      { userId: 'u2', connections: 1 },
    ])
  })
})
