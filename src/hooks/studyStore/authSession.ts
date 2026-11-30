import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import {
  clearStoredAuthToken,
  setStoredAuthToken,
} from '../../api/client';
import type { QuizSession, UserAccount } from '../../types/study';
import { loadActiveQuizDraft } from './storage';

export type AuthSessionSetters = {
  readonly authTokenRef: MutableRefObject<string | null>;
  readonly authGenRef: MutableRefObject<number>;
  readonly pendingSyncRef: MutableRefObject<{
    account: UserAccount;
    gen: number;
  } | null>;
  readonly cloudAccountRef: MutableRefObject<UserAccount | null>;
  readonly backendOnlineRef: MutableRefObject<boolean>;
  readonly submittedQuizIdRef: MutableRefObject<string | null>;
  readonly setAuthToken: Dispatch<SetStateAction<string | null>>;
  readonly setCloudAccount: Dispatch<SetStateAction<UserAccount | null>>;
  readonly setBackendOnline: Dispatch<SetStateAction<boolean>>;
  readonly setPinUnlocked: Dispatch<SetStateAction<boolean>>;
  readonly setActiveQuiz: Dispatch<SetStateAction<QuizSession | null>>;
};

/** Apply a successful cloud login/register session. */
export function applyAuthenticatedSession(
  setters: AuthSessionSetters,
  input: {
    readonly token: string;
    readonly account: UserAccount;
    readonly loadQuizDraft: boolean;
  }
): void {
  setters.authGenRef.current += 1;
  setters.pendingSyncRef.current = null;
  setStoredAuthToken(input.token);
  setters.authTokenRef.current = input.token;
  setters.setAuthToken(input.token);
  setters.backendOnlineRef.current = true;
  setters.setBackendOnline(true);
  setters.cloudAccountRef.current = input.account;
  setters.setCloudAccount(input.account);
  setters.setPinUnlocked(false);
  setters.submittedQuizIdRef.current = null;
  if (input.loadQuizDraft) {
    setters.setActiveQuiz(loadActiveQuizDraft(input.account.id));
  } else {
    setters.setActiveQuiz(null);
  }
}

/** Clear local auth session after logout / revoke. */
export function clearAuthenticatedSession(setters: AuthSessionSetters): void {
  setters.authGenRef.current += 1;
  setters.pendingSyncRef.current = null;
  clearStoredAuthToken();
  setters.authTokenRef.current = null;
  setters.setAuthToken(null);
  setters.cloudAccountRef.current = null;
  setters.setCloudAccount(null);
  setters.setPinUnlocked(false);
  setters.submittedQuizIdRef.current = null;
  setters.setActiveQuiz(null);
}
