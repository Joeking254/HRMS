import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scryptCallback);

const PASSWORD_HASH_VERSION = "s1";
const PASSWORD_SALT_BYTES = 16;
const PASSWORD_KEY_BYTES = 64;

export async function hashLocalPassword(password: string): Promise<string> {
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const derivedKey = (await scryptAsync(
    password,
    salt,
    PASSWORD_KEY_BYTES
  )) as Buffer;

  return `${PASSWORD_HASH_VERSION}$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyLocalPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const [version, saltHex, hashHex] = storedHash.split("$");
  if (
    version !== PASSWORD_HASH_VERSION ||
    !saltHex ||
    !hashHex ||
    saltHex.length % 2 !== 0 ||
    hashHex.length % 2 !== 0
  ) {
    return false;
  }

  try {
    const salt = Buffer.from(saltHex, "hex");
    const expectedKey = Buffer.from(hashHex, "hex");
    const actualKey = (await scryptAsync(
      password,
      salt,
      expectedKey.length
    )) as Buffer;

    if (actualKey.length !== expectedKey.length) {
      return false;
    }

    return timingSafeEqual(actualKey, expectedKey);
  } catch {
    return false;
  }
}
