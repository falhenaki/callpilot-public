import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
  CognitoUserPool,
  type CognitoUserSession,
} from "amazon-cognito-identity-js";

const UserPoolId = import.meta.env.VITE_USER_POOL_ID as string | undefined;
const ClientId = import.meta.env.VITE_USER_POOL_CLIENT_ID as string | undefined;

let pool: CognitoUserPool | null = null;
function userPool(): CognitoUserPool {
  if (!pool) {
    if (!UserPoolId || !ClientId) {
      throw new Error("Cognito is not configured (VITE_USER_POOL_ID / VITE_USER_POOL_CLIENT_ID)");
    }
    pool = new CognitoUserPool({ UserPoolId, ClientId });
  }
  return pool;
}

function cognitoUser(email: string): CognitoUser {
  return new CognitoUser({ Username: email, Pool: userPool() });
}

export async function signUp(email: string, password: string, name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    userPool().signUp(
      email,
      password,
      [
        new CognitoUserAttribute({ Name: "email", Value: email }),
        new CognitoUserAttribute({ Name: "name", Value: name }),
      ],
      [],
      (err) => (err ? reject(err) : resolve()),
    );
  });
}

export async function confirmSignUp(email: string, code: string): Promise<void> {
  return new Promise((resolve, reject) => {
    cognitoUser(email).confirmRegistration(code, true, (err) => (err ? reject(err) : resolve()));
  });
}

export async function resendCode(email: string): Promise<void> {
  return new Promise((resolve, reject) => {
    cognitoUser(email).resendConfirmationCode((err) => (err ? reject(err) : resolve()));
  });
}

export async function signIn(email: string, password: string): Promise<void> {
  return new Promise((resolve, reject) => {
    cognitoUser(email).authenticateUser(
      new AuthenticationDetails({ Username: email, Password: password }),
      {
        onSuccess: () => resolve(),
        onFailure: (err) => reject(err),
      },
    );
  });
}

export function signOut(): void {
  userPool().getCurrentUser()?.signOut();
}

export interface CurrentUser {
  email: string;
  name?: string;
}

/** Returns the signed-in user, refreshing the session if needed, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const user = userPool().getCurrentUser();
  if (!user) return null;
  return new Promise((resolve) => {
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err || !session?.isValid()) {
        resolve(null);
        return;
      }
      const payload = session.getIdToken().payload;
      const email = payload.email as string | undefined;
      const name = typeof payload.name === "string" ? payload.name : undefined;
      resolve({ email: email ?? user.getUsername(), name });
    });
  });
}

/** The current ID token (JWT) for Authorization headers, or null. */
export async function getIdToken(): Promise<string | null> {
  const user = userPool().getCurrentUser();
  if (!user) return null;
  return new Promise((resolve) => {
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      resolve(err || !session?.isValid() ? null : session.getIdToken().getJwtToken());
    });
  });
}
