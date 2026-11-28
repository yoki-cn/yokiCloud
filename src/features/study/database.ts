import { emptyData, type StudyData } from "./model";
import { validateData, type Backup } from "./validation";

export const DATABASE_NAME = "yokiCloud-study-tracker";
export const DATABASE_VERSION = 2;
export class ConflictError extends Error {
  constructor() {
    super(
      "另一个标签页已更新数据。当前草稿已保留，请导出草稿或重新加载后重试。",
    );
  }
}

// V1 used the same atomic document; V2 adds the date display preference.
export function migrateDocument(value: unknown): StudyData {
  if (!value || typeof value !== "object") throw new Error("数据库内容损坏");
  const d = structuredClone(value) as StudyData & { schema: number };
  if ((d.schema as number) === 1) {
    d.schema = 2;
    d.settings.dateFormat = "iso";
  }
  validateData(d);
  return d;
}
export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("当前浏览器不支持 IndexedDB"));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    let migrationError: unknown;
    let blocked = false;
    request.onupgradeneeded = () => {
      const db = request.result;
      const tx = request.transaction!;
      if (!db.objectStoreNames.contains("state")) db.createObjectStore("state");
      const store = tx.objectStore("state");
      const existing = store.get("document");
      existing.onsuccess = () => {
        if (existing.result) {
          try {
            store.put(migrateDocument(existing.result), "document");
          } catch (error) {
            migrationError = error;
            tx.abort();
          }
        }
      };
    };
    request.onerror = () =>
      reject(migrationError ?? request.error ?? new Error("数据库打开失败"));
    request.onblocked = () => {
      blocked = true;
      reject(
        new Error("数据库升级被旧标签页阻塞，请关闭其他学习管理页面后重试"),
      );
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
export async function readData(): Promise<StudyData> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("state", "readonly");
    const request = tx.objectStore("state").get("document");
    let value: StudyData;
    request.onsuccess = () => {
      try {
        value = request.result ? migrateDocument(request.result) : emptyData();
      } catch (error) {
        reject(error);
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve(value);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("数据库读取失败"));
    };
  });
}
export async function saveData(
  draft: StudyData,
  expectedRevision: number,
  mode: "edit" | "backup" | "restore" = "edit",
): Promise<StudyData> {
  validateData(draft);
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("state", "readwrite");
    const store = tx.objectStore("state");
    const request = store.get("document");
    let saved: StudyData;
    let failure: unknown;
    request.onsuccess = () => {
      try {
        const current: StudyData | undefined = request.result;
        if ((current?.meta.revision ?? 0) !== expectedRevision)
          throw new ConflictError();
        saved = structuredClone(draft);
        const now = new Date().toISOString();
        saved.meta.revision = expectedRevision + 1;
        saved.meta.savedAt = now;
        if (mode === "backup") {
          saved.meta.backupAt = now;
          saved.meta.backupRevision = saved.meta.revision;
        }
        if (mode === "restore") {
          saved.meta.importedAt = now;
          saved.meta.backupAt = current?.meta.backupAt ?? null;
          saved.meta.backupRevision = current?.meta.backupRevision ?? null;
        }
        validateData(saved);
        store.put(saved, "document");
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve(saved);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(
        failure ?? tx.error ?? new Error("数据保存失败，请检查浏览器存储空间"),
      );
    };
  });
}
export function makeBackup(data: StudyData): Backup {
  validateData(data);
  return {
    app: DATABASE_NAME,
    version: 2,
    exportedAt: new Date().toISOString(),
    revision: data.meta.revision,
    data: structuredClone(data),
  };
}
export function downloadBackup(data: StudyData, draft = false) {
  const backup = makeBackup(data);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `yokiCloud-study-${draft ? "unsaved-draft" : "backup"}-${backup.exportedAt.replace(/[:.]/g, "-")}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
