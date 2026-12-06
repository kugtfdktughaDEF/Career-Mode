# Career Mode — Security Specification & Threat Model

## 1. Data Invariants

1. **Strict Tenant Isolation**: Every `users/{userId}` document is readable and writable exclusively by `request.auth.uid == userId`. No user can list `/users`.
2. **Career Ownership**: Every `careers/{careerId}` document must have `ownerId == request.auth.uid` on creation, `ownerId` is immutable on update, and `list` queries are enforced server-side via `resource.data.ownerId == request.auth.uid`.
3. **Subcollection Master Gate**: All 16 career subcollections (`players`, `teams`, `seasons`, `games`, `statistics`, `attributes`, `badges`, `xpTransactions`, `achievements`, `careerEvents`, `recruiting`, `contracts`, `endorsements`, `relationships`, `injuries`, `leagues`) enforce both `ownerId == request.auth.uid` AND parent career ownership verification (`get(...)` / `getAfter(...)` on `/careers/{careerId}`).
4. **Verified Auth & Server Time**: All writes mandate `request.auth != null && request.auth.token.email_verified == true`. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
5. **No Ghost Fields or Unbounded Strings**: Every collection enforces `keys().hasAll(...) && keys().hasOnly(...)`, `affectedKeys().hasOnly(...)` on update, `isValidId()` regex (`^[a-zA-Z0-9_\\-]+$`, max 128 chars), and explicit `.size()` bounds on every string.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target | Attack Vector | Expected Result |
|---|--------|---------------|-----------------|
| 1 | `/users/other_uid` | Cross-tenant read (`get`) by signed-in user | `PERMISSION_DENIED` |
| 2 | `/users` | User directory scraping (`list`) | `PERMISSION_DENIED` |
| 3 | `/users/{uid}` | Unverified email creating user profile | `PERMISSION_DENIED` |
| 4 | `/users/{uid}` | Shadow field injection (`isAdmin: true`) | `PERMISSION_DENIED` |
| 5 | `/careers/{id}` | Identity spoofing (`ownerId` set to another UID) | `PERMISSION_DENIED` |
| 6 | `/careers/{id}` | Client-forged `createdAt` timestamp (`new Date(0)`) | `PERMISSION_DENIED` |
| 7 | `/careers/{id}` | Unbounded 1MB string injected into `name` or `careerId` | `PERMISSION_DENIED` |
| 8 | `/careers` | Unscoped collection `list` without `ownerId == uid` filter | `PERMISSION_DENIED` |
| 9 | `/careers/{id}` | Mutating immutable `ownerId` or `createdAt` on update | `PERMISSION_DENIED` |
| 10 | `/careers/{id}/players/{pid}` | Creating a player inside another user's career | `PERMISSION_DENIED` |
| 11 | `/careers/{id}/xpTransactions/{tx}` | Updating or deleting an immutable XP ledger entry | `PERMISSION_DENIED` |
| 12 | `/careers/{id}/games/{gid}` | Out-of-range numeric stats (`points: -50`, `overallRating: 999`) | `PERMISSION_DENIED` |

## 3. Rules Verification Test Runner (`firestore.rules.test.ts` Reference)

```ts
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';

export async function runDirtyDozenSuite() {
  const testEnv = await initializeTestEnvironment({
    projectId: 'career-mode-security-audit',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8') },
  });

  const alice = testEnv.authenticatedContext('alice', { email: 'alice@example.com', email_verified: true });
  const unverified = testEnv.authenticatedContext('mallory', { email: 'mallory@example.com', email_verified: false });

  await assertFails(getDoc(doc(alice.firestore(), 'users/bob')));
  await assertFails(getDocs(collection(alice.firestore(), 'users')));
  await assertFails(setDoc(doc(unverified.firestore(), 'users/mallory'), { uid: 'mallory', email: 'mallory@example.com', displayName: 'Mallory' }));
  await assertFails(setDoc(doc(alice.firestore(), 'users/alice'), { uid: 'alice', email: 'alice@example.com', displayName: 'Alice', isAdmin: true }));
  await assertFails(setDoc(doc(alice.firestore(), 'careers/c1'), { id: 'c1', ownerId: 'bob', name: 'Spoofed' }));
  await assertFails(getDocs(collection(alice.firestore(), 'careers')));
  await assertFails(updateDoc(doc(alice.firestore(), 'careers/c1'), { ownerId: 'bob' }));
  await assertFails(setDoc(doc(alice.firestore(), 'careers/bobs_career/players/p1'), { id: 'p1', careerId: 'bobs_career', ownerId: 'alice' }));

  await testEnv.cleanup();
}
```
