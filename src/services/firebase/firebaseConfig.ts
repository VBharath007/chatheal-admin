import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { apiBase } from "@/lib/api";

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

export const FIRESTORE_COLLECTIONS = {
  FOODS: "foods",
  RECIPES: "recipes",
  UNITS: "units",
  NUTRIENT_FACTORS: "nutrient_factors",
} as const;

const envConfig: FirebaseWebConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
};

let cachedConfig: FirebaseWebConfig | null =
  envConfig.apiKey && envConfig.authDomain && envConfig.projectId
    ? envConfig
    : null;

let configPromise: Promise<FirebaseWebConfig | null> | null = null;

export async function resolveFirebaseWebConfig(): Promise<FirebaseWebConfig | null> {
  if (cachedConfig) return cachedConfig;
  if (configPromise) return configPromise;

  configPromise = (async () => {
    try {
      const res = await fetch(`${apiBase()}/auth/social/config`, {
        credentials: "include",
      });
      if (res.ok) {
        const remote = await res.json();
        if (remote?.apiKey && remote?.authDomain && remote?.projectId) {
          cachedConfig = remote;
          return remote;
        }
      }
    } catch {
      // Backend may be unavailable in offline/static preview mode
    }
    return null;
  })();

  return configPromise;
}

export async function getFirebaseApp(): Promise<FirebaseApp | null> {
  const cfg = await resolveFirebaseWebConfig();
  if (!cfg) return null;
  return getApps().length ? getApp() : initializeApp(cfg);
}

export async function getFirestoreDb(): Promise<Firestore | null> {
  const app = await getFirebaseApp();
  if (!app) return null;
  return getFirestore(app);
}

export async function getFirebaseAuthInstance(): Promise<Auth | null> {
  const app = await getFirebaseApp();
  if (!app) return null;
  return getAuth(app);
}
