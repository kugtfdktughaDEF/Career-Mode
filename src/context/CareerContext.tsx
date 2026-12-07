import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  completePlayerTraining,
  createCareerWithPlayer,
  createGameEntry,
  deleteGameEntry,
  ensureCareerProgressionInitialized,
  listUserCareers,
  loadCareerWorkspace,
  renameCareer,
  setCareerArchived,
  updateGameEntry,
  updatePlayerBio,
  updatePlayerDevelopmentProfile,
  upgradePlayerAttribute,
  uploadPlayerPortrait,
} from '../services/careerService';
import { updateActiveCareerId } from '../services/userService';
import {
  AttributeKey,
  Career,
  CareerWorkspaceData,
  CreatePlayerInput,
  DevelopmentProfile,
  GameEntryInput,
  GameRecord,
  PlayerRecord,
  TrainingSessionRecord,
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
  logGame: (input: GameEntryInput, preallocatedGameId: string) => Promise<GameRecord>;
  editGame: (existingGame: GameRecord, input: GameEntryInput) => Promise<GameRecord>;
  removeGame: (targetGame: GameRecord) => Promise<void>;
  upgradeAttribute: (
    attributeKey: AttributeKey,
  ) => Promise<{ newValue: number; newOvr: number; cost: number }>;
  runTrainingSession: (drillKey: string) => Promise<TrainingSessionRecord>;
  updateDevelopmentSettings: (updates: {
    developmentProfile: DevelopmentProfile;
    customDevRate: number;
    age: number;
  }) => Promise<void>;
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

  const preferredCareerIdRef = useRef<string | null>(userProfile?.activeCareerId ?? null);
  preferredCareerIdRef.current = userProfile?.activeCareerId ?? null;
  const activeCareerIdRef = useRef<string | null>(activeCareerId);
  activeCareerIdRef.current = activeCareerId;
  const workspaceReqSeqRef = useRef(0);

  const fetchCareers = useCallback(
    async (overridePreferredId?: string | null) => {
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
        const preferredId =
          overridePreferredId !== undefined
            ? overridePreferredId
            : activeCareerIdRef.current || preferredCareerIdRef.current;
        const validPreferred =
          preferredId && list.some((c) => c.id === preferredId && !c.archived);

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
    },
    [authReady, user],
  );

  useEffect(() => {
    void fetchCareers();
  }, [fetchCareers]);

  useEffect(() => {
    const profilePreferred = userProfile?.activeCareerId;
    if (!profilePreferred || careers.length === 0) return;
    if (
      !activeCareerIdRef.current &&
      careers.some((c) => c.id === profilePreferred && !c.archived)
    ) {
      setActiveCareerId(profilePreferred);
    }
  }, [userProfile?.activeCareerId, careers]);

  const fetchWorkspace = useCallback(async () => {
    const reqId = ++workspaceReqSeqRef.current;
    if (!authReady || !user || !activeCareerId) {
      setWorkspace(null);
      setLoadingWorkspace(false);
      return;
    }

    setLoadingWorkspace(true);
    setError(null);
    try {
      let data = await loadCareerWorkspace(user.uid, activeCareerId);
      if (reqId !== workspaceReqSeqRef.current) return;
      if (data) {
        const migrated = await ensureCareerProgressionInitialized(user.uid, data);
        if (reqId !== workspaceReqSeqRef.current) return;
        if (migrated) {
          data = await loadCareerWorkspace(user.uid, activeCareerId);
          if (reqId !== workspaceReqSeqRef.current) return;
        }
      }
      setWorkspace(data);
    } catch (err) {
      if (reqId !== workspaceReqSeqRef.current) return;
      console.error(err);
      setError('Failed to load active career details.');
    } finally {
      if (reqId === workspaceReqSeqRef.current) {
        setLoadingWorkspace(false);
      }
    }
  }, [authReady, user, activeCareerId]);

  useEffect(() => {
    void fetchWorkspace();
  }, [fetchWorkspace]);

  const selectCareer = useCallback(
    async (careerId: string) => {
      if (!user) return;
      preferredCareerIdRef.current = careerId;
      activeCareerIdRef.current = careerId;
      setActiveCareerId(careerId);
      try {
        await updateActiveCareerId(user.uid, careerId);
        await refreshUserProfile();
      } catch (err) {
        console.warn('Unable to sync activeCareerId on user profile:', err);
      }
    },
    [user, refreshUserProfile],
  );

  const createCareer = useCallback(
    async (input: CreatePlayerInput): Promise<Career> => {
      if (!user) {
        throw new Error('Authentication required.');
      }
      const created = await createCareerWithPlayer(user.uid, input);
      preferredCareerIdRef.current = created.id;
      activeCareerIdRef.current = created.id;
      await fetchCareers(created.id);
      try {
        await refreshUserProfile();
      } catch (err) {
        console.warn('Unable to refresh user profile after career creation:', err);
      }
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
        try {
          await updateActiveCareerId(user.uid, nextActive);
          await refreshUserProfile();
        } catch (err) {
          console.warn('Unable to sync activeCareerId after archiving career:', err);
        }
      } else if (!archived && !activeCareerId) {
        setActiveCareerId(careerId);
        try {
          await updateActiveCareerId(user.uid, careerId);
          await refreshUserProfile();
        } catch (err) {
          console.warn('Unable to sync activeCareerId after restoring career:', err);
        }
      } else if (careerId === activeCareerId) {
        await fetchWorkspace();
      }
    },
    [user, activeCareerId, fetchWorkspace, refreshUserProfile],
  );

  const savePlayerBio = useCallback(
    async (careerId: string, player: PlayerRecord, updates: Partial<PlayerRecord>) => {
      await updatePlayerBio(careerId, player, updates, workspace);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
    },
    [fetchCareers, fetchWorkspace, workspace],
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

  const logGame = useCallback(
    async (input: GameEntryInput, preallocatedGameId: string): Promise<GameRecord> => {
      if (!user || !workspace) {
        throw new Error('Select or create a career before logging a game.');
      }
      const saved = await createGameEntry(user.uid, workspace, input, preallocatedGameId);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
      return saved;
    },
    [user, workspace, fetchCareers, fetchWorkspace],
  );

  const editGame = useCallback(
    async (existingGame: GameRecord, input: GameEntryInput): Promise<GameRecord> => {
      if (!user || !workspace) {
        throw new Error('Select or create a career before editing a game.');
      }
      const saved = await updateGameEntry(user.uid, workspace, existingGame, input);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
      return saved;
    },
    [user, workspace, fetchCareers, fetchWorkspace],
  );

  const removeGame = useCallback(
    async (targetGame: GameRecord): Promise<void> => {
      if (!user || !workspace) {
        throw new Error('Select or create a career before deleting a game.');
      }
      await deleteGameEntry(user.uid, workspace, targetGame);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
    },
    [user, workspace, fetchCareers, fetchWorkspace],
  );

  const upgradeAttribute = useCallback(
    async (attributeKey: AttributeKey) => {
      if (!user || !workspace) {
        throw new Error('Select or create a career before upgrading attributes.');
      }
      const res = await upgradePlayerAttribute(user.uid, workspace, attributeKey);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
      return res;
    },
    [user, workspace, fetchCareers, fetchWorkspace],
  );

  const runTrainingSession = useCallback(
    async (drillKey: string): Promise<TrainingSessionRecord> => {
      if (!user || !workspace) {
        throw new Error('Select or create a career before starting training.');
      }
      const session = await completePlayerTraining(user.uid, workspace, drillKey);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
      return session;
    },
    [user, workspace, fetchCareers, fetchWorkspace],
  );

  const updateDevelopmentSettings = useCallback(
    async (updates: {
      developmentProfile: DevelopmentProfile;
      customDevRate: number;
      age: number;
    }) => {
      if (!user || !workspace) {
        throw new Error('Select or create a career before updating development settings.');
      }
      await updatePlayerDevelopmentProfile(user.uid, workspace, updates);
      await Promise.all([fetchCareers(), fetchWorkspace()]);
    },
    [user, workspace, fetchCareers, fetchWorkspace],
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
        refreshCareers: () => fetchCareers(),
        refreshWorkspace: fetchWorkspace,
        selectCareer,
        createCareer,
        renameCareerSave,
        archiveCareerSave,
        savePlayerBio,
        uploadPortrait,
        logGame,
        editGame,
        removeGame,
        upgradeAttribute,
        runTrainingSession,
        updateDevelopmentSettings,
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
