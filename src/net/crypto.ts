// keeps a drawn card readable only by the phone that drew it
// the host and each phone swap public keys (ecdh p-256) and lock the card with the shared key (aes-gcm)

import { load, save } from '../lib/storage'

const ALG = { name: 'ECDH', namedCurve: 'P-256' } as const

export interface Sealed { iv: string; data: string }
export interface KeyPair { priv: CryptoKey; pub: JsonWebKey }

// web crypto only exists on https and localhost, phones on a plain http wifi address skip it
export const canEncrypt = () => typeof crypto !== 'undefined' && !!crypto.subtle

const toB64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

// loads this screen's key pair, or makes and saves one the first time
export async function loadKeyPair(storageKey: string, store: Storage): Promise<KeyPair | null> {
  if (!canEncrypt()) return null
  const saved = load<{ priv: JsonWebKey; pub: JsonWebKey } | null>(storageKey, null, store)
  if (saved) return { priv: await crypto.subtle.importKey('jwk', saved.priv, ALG, false, ['deriveKey']), pub: saved.pub }
  const kp = await crypto.subtle.generateKey(ALG, true, ['deriveKey'])
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey)
  const pub = await crypto.subtle.exportKey('jwk', kp.publicKey)
  save(storageKey, { priv, pub }, store)
  return { priv: kp.privateKey, pub }
}

// the key both sides can work out on their own and nobody listening can
const cache = new Map<string, Promise<CryptoKey>>()
export function sharedKey(mine: KeyPair, theirs: JsonWebKey): Promise<CryptoKey> {
  const id = `${mine.pub.x}:${theirs.x}:${theirs.y}`
  let key = cache.get(id)
  if (!key) {
    key = crypto.subtle
      .importKey('jwk', theirs, ALG, false, [])
      .then((pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, mine.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']))
    cache.set(id, key)
  }
  return key
}

// locks some json
export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value)))
  return { iv: toB64(iv), data: toB64(data) }
}

// unlocks it again, throws if it wasn't meant for us
export async function unseal<T>(key: CryptoKey, box: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data))
  return JSON.parse(new TextDecoder().decode(plain)) as T
}
