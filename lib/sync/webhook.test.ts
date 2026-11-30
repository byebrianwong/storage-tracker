import { describe, expect, it } from 'vitest'
import { computeSignature, handshakeDecision, verifySignature } from './webhook'

describe('handshakeDecision', () => {
  it('saves the token from the verification request when none is saved yet', () => {
    expect(handshakeDecision({ verification_token: 'secret_abc' }, false)).toBe('store')
  })

  it('ignores a second verification request once a token is saved', () => {
    // Otherwise anyone could post a token of their choosing and then sign
    // forged events with it.
    expect(handshakeDecision({ verification_token: 'secret_other' }, true)).toBe('already_have_token')
  })

  it('treats an ordinary event as an event, even if it carries a token field', () => {
    expect(handshakeDecision({ type: 'page.created', verification_token: 'x' }, false)).toBe('not_handshake')
    expect(handshakeDecision({ type: 'page.created' }, true)).toBe('not_handshake')
  })

  it('ignores an empty or non-string token', () => {
    expect(handshakeDecision({ verification_token: '' }, false)).toBe('not_handshake')
    expect(handshakeDecision({ verification_token: 42 }, false)).toBe('not_handshake')
    expect(handshakeDecision({}, false)).toBe('not_handshake')
  })
})

describe('verifySignature', () => {
  it('accepts a body signed with the saved token and rejects anything else', () => {
    const body = '{"type":"page.created"}'
    const header = computeSignature(body, 'secret_abc')
    expect(verifySignature(body, header, 'secret_abc')).toBe(true)
    expect(verifySignature(body, header, 'secret_other')).toBe(false)
    expect(verifySignature(body + ' ', header, 'secret_abc')).toBe(false)
    expect(verifySignature(body, null, 'secret_abc')).toBe(false)
    expect(verifySignature(body, header, null)).toBe(false)
  })
})
