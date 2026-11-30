import { compare, hash } from 'bcryptjs'

const BCRYPT_ROUNDS = 12

export function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_ROUNDS)
}

export function verifyPassword(password: string, hashValue: string): Promise<boolean> {
  return compare(password, hashValue)
}
