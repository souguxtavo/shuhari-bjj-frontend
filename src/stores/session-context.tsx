import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ApiError } from '@/services/api';
import { authService } from '@/services/auth-service';
import { tokenStorage } from '@/services/token-storage';
import type {
  AuthResponse,
  DependentSummary,
  JoinInvitePayload,
  LoginPayload,
  MeResponse,
  MembershipSummary,
  RegisterInvitePayload,
  RegisterOwnerPayload,
  ThemePreference,
  UpdateProfilePayload,
  UserProfile,
} from '@/types/api';

interface SessionContextValue {
  isHydrating: boolean;
  isAuthenticated: boolean;
  accessToken: string | null;
  user: UserProfile | null;
  memberships: MembershipSummary[];
  dependents: DependentSummary[];
  activeAcademyId: number | null;
  activeMembership: MembershipSummary | null;
  activeAcademyDependents: DependentSummary[];
  activeDependentMembershipId: number | null;
  activeDependent: DependentSummary | null;
  themePreference: ThemePreference;
  setActiveAcademyId: (academyId: number) => Promise<void>;
  setActiveDependentMembershipId: (dependentMembershipId: number | null) => Promise<void>;
  login: (payload: LoginPayload) => Promise<AuthResponse>;
  registerOwner: (payload: RegisterOwnerPayload) => Promise<AuthResponse>;
  registerWithInvite: (payload: RegisterInvitePayload) => Promise<AuthResponse>;
  joinAcademyWithInvite: (payload: JoinInvitePayload) => Promise<MeResponse>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<UserProfile>;
  uploadAvatar: (file: { uri: string; name?: string; type?: string }) => Promise<UserProfile>;
  refreshProfile: () => Promise<MeResponse | null>;
  withAuth: <T>(operation: (token: string) => Promise<T>) => Promise<T>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [isHydrating, setIsHydrating] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<MembershipSummary[]>([]);
  const [dependents, setDependents] = useState<DependentSummary[]>([]);
  const [activeAcademyId, setActiveAcademyIdState] = useState<number | null>(null);
  const [activeDependentMembershipId, setActiveDependentState] = useState<number | null>(null);

  const accessTokenRef = useRef<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);

  accessTokenRef.current = accessToken;
  refreshTokenRef.current = refreshToken;

  const reconcileActiveIds = useCallback(
    async (
      nextMemberships: MembershipSummary[],
      nextDependents: DependentSummary[],
      preferredAcademyId: number | null,
      preferredDependentId: number | null,
    ) => {
      const validAcademy =
        nextMemberships.find((m) => m.academyId === preferredAcademyId)?.academyId ??
        nextMemberships[0]?.academyId ??
        null;

      const academyDeps = nextDependents.filter((d) => d.academyId === validAcademy);
      const validDependent =
        academyDeps.find((d) => d.membershipId === preferredDependentId)?.membershipId ?? null;

      setActiveAcademyIdState(validAcademy);
      setActiveDependentState(validDependent);
      await Promise.all([
        tokenStorage.saveActiveAcademy(validAcademy),
        tokenStorage.saveActiveDependent(validDependent),
      ]);
    },
    [],
  );

  const applyAuthResponse = useCallback(
    async (response: AuthResponse) => {
      accessTokenRef.current = response.accessToken;
      refreshTokenRef.current = response.refreshToken;
      setAccessToken(response.accessToken);
      setRefreshToken(response.refreshToken);
      setUser(response.user);
      setMemberships(response.memberships);
      setDependents(response.dependents);

      await tokenStorage.saveTokens(response.accessToken, response.refreshToken);
      await reconcileActiveIds(
        response.memberships,
        response.dependents,
        activeAcademyId,
        activeDependentMembershipId,
      );
    },
    [activeAcademyId, activeDependentMembershipId, reconcileActiveIds],
  );

  const applyMeResponse = useCallback(
    async (me: MeResponse, preferredAcademyId?: number | null, preferredDependentId?: number | null) => {
      setUser(me.user);
      setMemberships(me.memberships);
      setDependents(me.dependents);
      await reconcileActiveIds(
        me.memberships,
        me.dependents,
        preferredAcademyId !== undefined ? preferredAcademyId : activeAcademyId,
        preferredDependentId !== undefined ? preferredDependentId : activeDependentMembershipId,
      );
    },
    [activeAcademyId, activeDependentMembershipId, reconcileActiveIds],
  );

  const logout = useCallback(async () => {
    accessTokenRef.current = null;
    refreshTokenRef.current = null;
    setAccessToken(null);
    setRefreshToken(null);
    setUser(null);
    setMemberships([]);
    setDependents([]);
    setActiveAcademyIdState(null);
    setActiveDependentState(null);
    await tokenStorage.clearAll();
  }, []);

  const attemptRefresh = useCallback(async (): Promise<string | null> => {
    const currentRefresh = refreshTokenRef.current;
    if (!currentRefresh) {
      return null;
    }
    try {
      const refreshed = await authService.refresh(currentRefresh);
      await applyAuthResponse(refreshed);
      return refreshed.accessToken;
    } catch {
      await logout();
      return null;
    }
  }, [applyAuthResponse, logout]);

  const withAuth = useCallback(
    async <T,>(operation: (token: string) => Promise<T>): Promise<T> => {
      const token = accessTokenRef.current;
      if (!token) {
        throw new ApiError(401, 'Sessão expirada. Faça login novamente.');
      }
      try {
        return await operation(token);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          const newToken = await attemptRefresh();
          if (newToken) {
            return await operation(newToken);
          }
        }
        throw error;
      }
    },
    [attemptRefresh],
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await tokenStorage.load();
        if (!mounted) {
          return;
        }
        accessTokenRef.current = stored.accessToken;
        refreshTokenRef.current = stored.refreshToken;
        setAccessToken(stored.accessToken);
        setRefreshToken(stored.refreshToken);

        if (stored.accessToken) {
          try {
            const me = await authService.getMe(stored.accessToken);
            if (mounted) {
              await applyMeResponse(me, stored.activeAcademyId, stored.activeDependentId);
            }
          } catch (error) {
            if (error instanceof ApiError && error.status === 401 && stored.refreshToken) {
              try {
                const refreshed = await authService.refresh(stored.refreshToken);
                if (mounted) {
                  await applyAuthResponse(refreshed);
                }
              } catch {
                if (mounted) {
                  await logout();
                }
              }
            } else if (error instanceof ApiError && error.status === 401) {
              if (mounted) {
                await logout();
              }
            }
          }
        }
      } finally {
        if (mounted) {
          setIsHydrating(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const setActiveAcademyId = useCallback(
    async (academyId: number) => {
      setActiveAcademyIdState(academyId);
      setActiveDependentState(null);
      await Promise.all([
        tokenStorage.saveActiveAcademy(academyId),
        tokenStorage.saveActiveDependent(null),
      ]);
    },
    [],
  );

  const setActiveDependentMembershipId = useCallback(
    async (dependentMembershipId: number | null) => {
      setActiveDependentState(dependentMembershipId);
      await tokenStorage.saveActiveDependent(dependentMembershipId);
    },
    [],
  );

  const login = useCallback(
    async (payload: LoginPayload) => {
      const response = await authService.login(payload);
      await applyAuthResponse(response);
      return response;
    },
    [applyAuthResponse],
  );

  const registerOwner = useCallback(
    async (payload: RegisterOwnerPayload) => {
      const response = await authService.registerOwner(payload);
      await applyAuthResponse(response);
      return response;
    },
    [applyAuthResponse],
  );

  const registerWithInvite = useCallback(
    async (payload: RegisterInvitePayload) => {
      const response = await authService.registerWithInvite(payload);
      await applyAuthResponse(response);
      return response;
    },
    [applyAuthResponse],
  );

  const joinAcademyWithInvite = useCallback(
    async (payload: JoinInvitePayload) => {
      const me = await withAuth((token) => authService.joinAcademyWithInvite(token, payload));
      const newestAcademyId = me.memberships[me.memberships.length - 1]?.academyId ?? activeAcademyId;
      await applyMeResponse(me, newestAcademyId, null);
      return me;
    },
    [activeAcademyId, applyMeResponse, withAuth],
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      const updated = await withAuth((token) => authService.updateProfile(token, payload));
      setUser(updated);
      return updated;
    },
    [withAuth],
  );

  const uploadAvatar = useCallback(
    async (file: { uri: string; name?: string; type?: string }) => {
      const updated = await withAuth((token) => authService.uploadAvatar(token, file));
      setUser(updated);
      return updated;
    },
    [withAuth],
  );

  const refreshProfile = useCallback(async () => {
    if (!accessTokenRef.current) {
      return null;
    }
    const me = await withAuth((token) => authService.getMe(token));
    await applyMeResponse(me);
    return me;
  }, [applyMeResponse, withAuth]);

  const activeMembership = useMemo(
    () => memberships.find((m) => m.academyId === activeAcademyId) ?? memberships[0] ?? null,
    [memberships, activeAcademyId],
  );

  const activeAcademyDependents = useMemo(
    () => dependents.filter((d) => d.academyId === (activeMembership?.academyId ?? activeAcademyId)),
    [dependents, activeMembership, activeAcademyId],
  );

  const activeDependent = useMemo(
    () =>
      activeAcademyDependents.find((d) => d.membershipId === activeDependentMembershipId) ?? null,
    [activeAcademyDependents, activeDependentMembershipId],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      isHydrating,
      isAuthenticated: Boolean(accessToken && user),
      accessToken,
      user,
      memberships,
      dependents,
      activeAcademyId: activeMembership?.academyId ?? activeAcademyId,
      activeMembership,
      activeAcademyDependents,
      activeDependentMembershipId,
      activeDependent,
      themePreference: user?.themePreference ?? 'LIGHT',
      setActiveAcademyId,
      setActiveDependentMembershipId,
      login,
      registerOwner,
      registerWithInvite,
      joinAcademyWithInvite,
      updateProfile,
      uploadAvatar,
      refreshProfile,
      withAuth,
      logout,
    }),
    [
      isHydrating,
      accessToken,
      user,
      memberships,
      dependents,
      activeAcademyId,
      activeMembership,
      activeAcademyDependents,
      activeDependentMembershipId,
      activeDependent,
      setActiveAcademyId,
      setActiveDependentMembershipId,
      login,
      registerOwner,
      registerWithInvite,
      joinAcademyWithInvite,
      updateProfile,
      uploadAvatar,
      refreshProfile,
      withAuth,
      logout,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession deve ser utilizado dentro de SessionProvider.');
  }
  return ctx;
}

export function useOptionalSession(): SessionContextValue | null {
  return useContext(SessionContext);
}
