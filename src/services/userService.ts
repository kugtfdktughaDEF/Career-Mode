import { User } from 'firebase/auth';
import { deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserPreferences, UserProfile } from '../types/career';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  defaultPlatform: 'PS5',
  defaultQuarterLength: 12,
  compactTables: false,
  measurementSystem: 'Imperial',
};

export async function syncUserProfile(firebaseUser: User): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  const ref = doc(db, 'users', firebaseUser.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile & { photoURL?: string | null };
      if (data.photoURL === null) {
        try {
          await updateDoc(ref, {
            photoURL: deleteField(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal cleanup for legacy documents
        }
      }
      return {
        ...data,
        photoURL: typeof data.photoURL === 'string' && data.photoURL.trim() ? data.photoURL : undefined,
        preferences: data.preferences || DEFAULT_USER_PREFERENCES,
      };
    }

    const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Coach').slice(0, 120);
    const email = (firebaseUser.email || 'user@careermode.app').slice(0, 254);
    const photoURL = (firebaseUser.photoURL || '').slice(0, 512);

    const payload: Record<string, unknown> = {
      uid: firebaseUser.uid,
      email,
      displayName,
      activeCareerId: null,
      preferences: DEFAULT_USER_PREFERENCES,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);

    return {
      uid: firebaseUser.uid,
      email,
      displayName,
      photoURL: photoURL || undefined,
      activeCareerId: null,
      preferences: DEFAULT_USER_PREFERENCES,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateActiveCareerId(uid: string, careerId: string | null): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeCareerId: careerId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserSettings(
  uid: string,
  displayName: string,
  preferences: UserPreferences,
): Promise<void> {
  const cleanName = displayName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  const sanitizedPrefs: UserPreferences = {
    defaultPlatform: preferences.defaultPlatform,
    defaultQuarterLength: Math.min(12, Math.max(5, Math.round(preferences.defaultQuarterLength))),
    compactTables: Boolean(preferences.compactTables),
    measurementSystem: preferences.measurementSystem,
  };

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      preferences: sanitizedPrefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
