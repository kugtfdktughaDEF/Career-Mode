import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createCareerWithPlayer,
  listUserCareers,
  loadCareerWorkspace,
  renameCareer,
  setCareerArchived,
  updatePlayerBio,
  uploadPlayerPortrait,
} from '../services/careerService';
import { updateActiveCareerId } from '../services/userService';
import {
  Career,
  CareerWorkspaceData,
  CreatePlayerInput,
  PlayerRecord,
} from '../types/career';
import { useAuth } from './AuthContext';

interface CareerContextValue {
  careers: Career[];
  activeCareerId: string | null;
  workspace: CareerWorkspaceData | null;
  loadingCareers: boolean;
  loadingWorkspace: boolean;
  error: string | null;
  refreshCareers: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  selectCareer: (careerId: string) => Promise<void>;
  createCareer: (input: CreatePlayerInput) => Promise<Career>;
  renameCareerSave: (careerId: string, name: string) => Promise<void>;
  archiveCareerSave: (careerId: string, archived: boolean) => Promise<void>;
  savePlayerBio: (
    careerId: string,
    player: PlayerRecord,
    updates: Partial<PlayerRecord>,
  ) => Promise<void>;
  uploadPortrait: (careerId: string, player: PlayerRecord, file: File) => Promise<string>;
}

const CareerContext = createContext<CareerContextValue | undefined>(undefined);

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const { user, userProfile, authReady, refreshUserProfile } = useAuth();
  const [careers, setCareers] = useState<Career[]>([]);
  const [activeCareerId, setActiveCareerId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<CareerWorkspaceData | null>(null);
  const [loadingCareers, setLoadingCareers] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCareers = useCallback(async () => {
    if (!authReady || !user) {
      setCareers([]);
      setActiveCareerId(null);
      setWorkspace(null);
      return;
    }

    setLoadingCareers(true);
    setError(null);
    try {
      const list = await listUserCareers(user.uid);
      setCareers(list);

      const nonArchived = list.filter((c) => !c.archived);
      const preferredId = userProfile?.activeCareerId;
      const validPreferred = preferredId && list.some((c) => c.id === preferredId && !c.archived);

      const nextActiveId = validPreferred
        ? preferredId
        : nonArchived[0]?.id || list[0]?.id || null;

      setActiveCareerId(nextActiveId);
    } catch (err) {
      console.error(err);
      setError('Failed to load careers from Firestore.');
    } finally {
      setLoadingCareers(false);
    }
  }, [authReady, user, userProfile?.activeCareerId]);

  useEffect(() => {
    void fetchCareers();
  }, [fetchCareers]);

  const fetchWorkspace = useCallback(async () => {
    if (!authReady || !user || !activeCareerId) {
      setWorkspace(null);
      return;
    }

    setLoadingWorkspace(true);
    setError(null);
    try {
      const data = await loadCareerWorkspace(user.uid, activeCareerId);
      setWorkspace(data);
    } catch (err) {
      console.error(err);
      setError('Failed to load active career details.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [authReady, user, activeCareerId]);

  useEffect(() => {
    void fetchWorkspace();
  }, [fetchWorkspace]);

  const selectCareer = useCallback(
    async (careerId: string) => {
      if (!user) return;
      setActiveCareerId(careerId);
      await updateActiveCareerId(user.uid, careerId);
      await refreshUserProfile();
    },
    [user, refreshUserProfile],
  );

  const createCareer = useCallback(
    async (input: CreatePlayerInput): Promise<Career> => {
      if (!user) {
        throw new Error('Authentication required.');
      }
      const created = await createCareerWithPlayer(user.uid, input);
      await fetchCareers();
      setActiveCareerId(created.id);
      await refreshUserProfile();
      return created;
    },
    [user, fetchCareers, refreshUserProfile],
  );

  const renameCareerSave = useCallback(
    async (careerId: string, name: string) => {
      await renameCareer(careerId, name);
      await fetchCareers();
      if (careerId === activeCareerId) {
        await fetchWorkspace();
      }
    },
    [activeCareerId, fetchCareers, fetchWorkspace],
  );

  const archiveCareerSave = useCallback(
    async (careerId: string, archived: boolean) => {
      if (!user) return;
      await setCareerArchived(careerId, archived);
      const updatedList = await listUserCareers(user.uid);
      setCareers(updatedList);

      if (archived && careerId === activeCareerId) {
        const nextActive = updatedList.find((c) => !c.archived)?.id || null;
        setActiveCareerId(nextActive);
        await updateActiveCareerId(user.uid, nextActive);
        await refreshUserProfile();
      } else if (!archived && !activeCareerId) {
        setActiveCareerId(careerId);
        await updateActiveCareerId(user.uid, careerId);
        await refreshUserProfile();
      } else if (careerId === activeCareerId) {
        await fetchWorkspace();
      }
    },
    [user, activeCareerId, fetchWorkspace, refreshUserProfile],
  );

  const savePlayerBio = useCallback(
    async (careerId: string, player: PlayerRecord, updates: Partial<PlayerRecord>) => {
      await updatePlayerBio(careerId, player, updates);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
    },
    [fetchCareers, fetchWorkspace],
  );

  const uploadPortrait = useCallback(
    async (careerId: string, player: PlayerRecord, file: File) => {
      if (!user) throw new Error('Authentication required.');
      const url = await uploadPlayerPortrait(user.uid, careerId, player, file);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
      return url;
    },
    [user, fetchCareers, fetchWorkspace],
  );

  return (
    <CareerContext.Provider
      value={{
        careers,
        activeCareerId,
        workspace,
        loadingCareers,
        loadingWorkspace,
        error,
        refreshCareers: fetchCareers,
        refreshWorkspace: fetchWorkspace,
        selectCareer,
        createCareer,
        renameCareerSave,
        archiveCareerSave,
        savePlayerBio,
        uploadPortrait,
      }}
    >
      {children}
    </CareerContext.Provider>
  );
}

export function useCareer(): CareerContextValue {
  const ctx = useContext(CareerContext);
  if (!ctx) {
    throw new Error('useCareer must be used within a CareerProvider');
  }
  return ctx;
}
