import { hash, verify, Algorithm } from "@node-rs/argon2";

// R01.2: passwords are stored only as salted Argon2id hashes.
// The library creates a random salt for every hash and stores it, together
// with the algorithm and cost settings, inside the hash string itself:
//   $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
// m = 19 MiB memory, t = 2 passes, p = 1 thread (OWASP recommendation).
const options = { algorithm: Algorithm.Argon2id };

export function hashPassword(password) {
  return hash(password, options);
}

export function verifyPassword(passwordHash, password) {
  return verify(passwordHash, password);
}

// A real hash of a random value. When a login names an unknown user we still
// verify against this, so the answer takes the same time as for a real user
// and response time does not reveal which usernames exist.
const dummyHash = hash(crypto.randomUUID(), options);
export async function verifyDummy(password) {
  await verify(await dummyHash, password);
  return false;
}
