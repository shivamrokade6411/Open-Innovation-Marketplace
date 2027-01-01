import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { extractSocketToken, authenticateSocket } from '../src/sockets/socketAuth';
import { registerChallengesNamespace, emitChallengeEvent } from '../src/sockets/challenges.socket';
import { emitLiveCountUpdate, emitSubmissionUpdate } from '../src/sockets/submissions.socket';
import { generateAccessToken } from '../src/utils/jwt.utils';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-value-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-value-at-least-32-chars';

describe('Phase 5 Socket.IO Auth, Room Isolation & Challenge Broadcasts', () => {
  it('rejects missing or mock placeholder tokens in socketAuth', () => {
    const mockSocket: any = {
      handshake: { auth: { token: 'mock-session-or-jwt' }, headers: {} },
      data: {}
    };
    assert.equal(extractSocketToken(mockSocket), null);

    let receivedError: Error | undefined;
    authenticateSocket(mockSocket, (err) => {
      receivedError = err;
    });
    assert.ok(receivedError);
    assert.match(receivedError.message, /Unauthorized/i);
  });

  it('accepts valid JWT access token in socketAuth handshake', () => {
    const token = generateAccessToken({
      userId: '507f1f77bcf86cd799439099',
      role: 'innovator',
      email: 'student@college.edu',
      type: 'access'
    });
    const mockSocket: any = {
      handshake: { auth: { token }, headers: {} },
      data: {}
    };

    let receivedError: Error | undefined;
    authenticateSocket(mockSocket, (err) => {
      receivedError = err;
    });
    assert.equal(receivedError, undefined);
    assert.equal(mockSocket.data.userId, '507f1f77bcf86cd799439099');
  });

  it('extracts accessToken cookie from socket handshake headers', () => {
    const token = generateAccessToken({
      userId: '507f1f77bcf86cd799439088',
      role: 'company',
      email: 'org@company.com',
      type: 'access'
    });
    const mockSocket: any = {
      handshake: { auth: {}, headers: { cookie: `other=1; accessToken=${token}` } },
      data: {}
    };
    assert.equal(extractSocketToken(mockSocket), token);
  });

  it('targets authorized vs public rooms correctly on /submissions and emits public /challenges events', () => {
    const server = http.createServer();
    const io = new SocketIOServer(server);
    registerChallengesNamespace(io);

    const emitted: Array<{ ns: string; room: string; event: string; payload: any }> = [];
    const origOf = io.of.bind(io);
    (io as any).of = (ns: string) => ({
      to: (room: string) => ({
        emit: (event: string, payload: any) => {
          emitted.push({ ns, room, event, payload });
        }
      })
    });

    emitChallengeEvent(io, 'challenge_published', {
      _id: '507f1f77bcf86cd799439011',
      slug: 'smart-campus',
      title: 'Smart Campus',
      status: 'active',
      category: 'fullstack'
    });
    emitSubmissionUpdate(io, '507f1f77bcf86cd799439011', { status: 'underReview', score: 85 });
    emitLiveCountUpdate(io, '507f1f77bcf86cd799439011', { draft: 2 });

    assert.equal(emitted.length, 3);
    assert.deepEqual(emitted[0].ns, '/challenges');
    assert.deepEqual(emitted[0].room, 'marketplace');
    assert.deepEqual(emitted[0].event, 'challenge_published');

    assert.deepEqual(emitted[1].ns, '/submissions');
    assert.deepEqual(emitted[1].room, 'challenge:507f1f77bcf86cd799439011:authorized');
    assert.deepEqual(emitted[1].event, 'submission_updated');

    assert.deepEqual(emitted[2].ns, '/submissions');
    assert.deepEqual(emitted[2].room, 'challenge:507f1f77bcf86cd799439011:counts');
    assert.deepEqual(emitted[2].event, 'live-count-update');

    (io as any).of = origOf;
    io.close();
  });
});
