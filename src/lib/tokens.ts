import { SignJWT, jwtVerify } from 'jose'

export interface AuthUser {
  id: string
  email: string
}

export async function signAccessToken(
  user: AuthUser,
  secret: string,
  ttlSeconds: number,
): Promise<string> {
  const key = new TextEncoder().encode(secret)
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .sign(key)
}

export async function verifyAccessToken(token: string, secret: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret))
    if (!payload.sub) return null
    return { id: payload.sub, email: (payload.email as string) ?? '' }
  } catch {
    return null
  }
}
