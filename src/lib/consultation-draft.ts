import { z } from "zod";
import { mseSchema, RISK_FLAGS } from "@/lib/psychiatry";

export const consultationDraftSchema = z.object({
  visitDate: z.string(), patientName: z.string(), age: z.string(), gender: z.string(), maritalStatus: z.string(),
  cellNo: z.string(), district: z.string(), occupation: z.string(), address: z.string(), primaryDiagnosis: z.string(),
  secondaryDiagnosis: z.string(), clinicalData: z.string(), informantName: z.string(), informantRelation: z.string(),
  informantPhone: z.string(), historyReliability: z.string(), nominatedRepresentative: z.string(),
  mse: mseSchema, riskFlag: z.enum(RISK_FLAGS), nextFollowup: z.string(),
  newRx: z.string(), newGrammage: z.string(), newDosage: z.string(), newDuration: z.string(), newFrequency: z.string(), newMealTiming: z.string(),
});
export type ConsultationDraft = z.infer<typeof consultationDraftSchema>;
export const DRAFT_INTERVAL_MS = 3000;
export function consultationDraftKey(userId: string, patientId: number | undefined): string {
  return `meditrack:draft:v1:${userId}:${patientId ?? "new"}`;
}

function openKeyDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("meditrack-private-draft-keys", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("keys");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Private draft storage is unavailable."));
  });
}

async function draftEncryptionKey(userId: string): Promise<CryptoKey> {
  const db = await openKeyDatabase();
  try {
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const request = db.transaction("keys", "readonly").objectStore("keys").get(userId);
      request.onsuccess = () => resolve(request.result as CryptoKey | undefined);
      request.onerror = () => reject(new Error("Private draft key is unavailable."));
    });
    if (existing) return existing;
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("keys", "readwrite");
      transaction.objectStore("keys").put(key, userId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error("Could not protect the offline draft."));
    });
    return key;
  } finally { db.close(); }
}

function encode(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}
function decode(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}
const encryptedSchema = z.object({ version: z.literal(1), iv: z.string(), ciphertext: z.string() });

export async function saveConsultationDraft(userId: string, patientId: number | undefined, data: ConsultationDraft) {
  const key = await draftEncryptionKey(userId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  localStorage.setItem(consultationDraftKey(userId, patientId), JSON.stringify({ version: 1, iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) }));
}
export async function loadConsultationDraft(userId: string, patientId: number | undefined): Promise<ConsultationDraft | null> {
  const value = localStorage.getItem(consultationDraftKey(userId, patientId));
  if (!value) return null;
  const envelope = encryptedSchema.parse(JSON.parse(value));
  const key = await draftEncryptionKey(userId);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(envelope.iv) }, key, decode(envelope.ciphertext));
  return consultationDraftSchema.parse(JSON.parse(new TextDecoder().decode(plaintext)));
}
export function clearConsultationDraft(userId: string, patientId: number | undefined) {
  localStorage.removeItem(consultationDraftKey(userId, patientId));
}