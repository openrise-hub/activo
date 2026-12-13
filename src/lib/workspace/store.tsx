"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { MemberRole } from "../../../convex/lib/rls";
import {
  applyAddMember,
  applyCreateCompany,
  applyRemoveMember,
  applyUpdateCompany,
  applyUpdateMemberRole,
  EMPTY_WORKSPACE_STATE,
  parsePersistedWorkspace,
  WORKSPACE_STORAGE_KEY,
  type PersistedWorkspaceState,
} from "./reducer";
import type {
  AddMemberArgs,
  CompanyMemberItem,
  CompanyRecord,
  CreateCompanyArgs,
  WorkspaceMutationResult,
} from "./types";

interface WorkspaceContextValue {
  readonly hydrated: boolean;
  readonly companies: readonly CompanyRecord[];
  readonly activeCompany: CompanyRecord | null;
  readonly activeMembers: readonly CompanyMemberItem[];
  readonly selectCompany: (companyId: string) => void;
  readonly createCompany: (input: CreateCompanyArgs) => CompanyRecord;
  readonly updateCompany: (
    companyId: string,
    input: CreateCompanyArgs
  ) => WorkspaceMutationResult;
  readonly addMember: (input: AddMemberArgs) => WorkspaceMutationResult;
  readonly updateMemberRole: (
    companyId: string,
    memberId: string,
    role: MemberRole
  ) => WorkspaceMutationResult;
  readonly removeMember: (
    companyId: string,
    memberId: string
  ) => WorkspaceMutationResult;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: PersistedWorkspaceState = EMPTY_WORKSPACE_STATE;

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeWorkspace(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === WORKSPACE_STORAGE_KEY) {
      emitChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getClientSnapshot(): PersistedWorkspaceState {
  const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = parsePersistedWorkspace(raw);
  }
  return cachedSnapshot;
}

function getServerSnapshot(): PersistedWorkspaceState {
  return EMPTY_WORKSPACE_STATE;
}

function writeSnapshot(next: PersistedWorkspaceState): void {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedSnapshot = next;
  window.localStorage.setItem(WORKSPACE_STORAGE_KEY, serialized);
  emitChange();
}

function commitIfOk(
  transition: { readonly next: PersistedWorkspaceState; readonly result: WorkspaceMutationResult }
): WorkspaceMutationResult {
  if (transition.result.ok) {
    writeSnapshot(transition.next);
  }
  return transition.result;
}

function useWorkspaceActions() {
  const selectCompany = useCallback((companyId: string) => {
    const current = getClientSnapshot();
    if (current.companies.some((company) => company.id === companyId)) {
      writeSnapshot({ ...current, activeCompanyId: companyId });
    }
  }, []);

  const createCompany = useCallback((input: CreateCompanyArgs): CompanyRecord => {
    const { next, company } = applyCreateCompany(getClientSnapshot(), input);
    writeSnapshot(next);
    return company;
  }, []);

  const updateCompany = useCallback(
    (companyId: string, input: CreateCompanyArgs): WorkspaceMutationResult =>
      commitIfOk(applyUpdateCompany(getClientSnapshot(), companyId, input)),
    []
  );

  const addMember = useCallback(
    (input: AddMemberArgs): WorkspaceMutationResult =>
      commitIfOk(applyAddMember(getClientSnapshot(), input)),
    []
  );

  const updateMemberRole = useCallback(
    (companyId: string, memberId: string, role: MemberRole): WorkspaceMutationResult =>
      commitIfOk(applyUpdateMemberRole(getClientSnapshot(), companyId, memberId, role)),
    []
  );

  const removeMember = useCallback(
    (companyId: string, memberId: string): WorkspaceMutationResult =>
      commitIfOk(applyRemoveMember(getClientSnapshot(), companyId, memberId)),
    []
  );

  return useMemo(
    () => ({
      selectCompany,
      createCompany,
      updateCompany,
      addMember,
      updateMemberRole,
      removeMember,
    }),
    [selectCompany, createCompany, updateCompany, addMember, updateMemberRole, removeMember]
  );
}

export function WorkspaceProvider({ children }: { readonly children: ReactNode }) {
  const state = useSyncExternalStore(
    subscribeWorkspace,
    getClientSnapshot,
    getServerSnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeWorkspace,
    () => true,
    () => false
  );
  const actions = useWorkspaceActions();

  const activeCompany = useMemo(
    () =>
      state.companies.find((company) => company.id === state.activeCompanyId) ??
      state.companies[0] ??
      null,
    [state.activeCompanyId, state.companies]
  );

  const activeMembers = useMemo(
    () =>
      activeCompany === null
        ? []
        : state.members.filter((member) => member.companyId === activeCompany.id),
    [activeCompany, state.members]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      hydrated,
      companies: state.companies,
      activeCompany,
      activeMembers,
      ...actions,
    }),
    [hydrated, state.companies, activeCompany, activeMembers, actions]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (ctx === null) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  }
  return ctx;
}
