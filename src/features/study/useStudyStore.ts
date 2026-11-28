import { useCallback, useEffect, useRef, useState } from "react";
import { execute, type StudyCommand } from "./commands";
import { downloadBackup, readData, saveData } from "./database";
import { emptyData, type StudyData } from "./model";
import type { Backup } from "./validation";

export function useStudyStore() {
  const [data, setData] = useState<StudyData | null>(null);
  const [status, setStatus] = useState<
    "loading" | "saved" | "saving" | "failed"
  >("loading");
  const [error, setError] = useState("");
  const current = useRef<StudyData | null>(null);
  const pending = useRef<{
    data: StudyData;
    revision: number;
    mode: "edit" | "backup" | "restore";
  } | null>(null);
  const busy = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const accept = (value: StudyData) => {
    current.current = value;
    setData(value);
  };
  const reload = useCallback(async () => {
    if (busy.current || pending.current) return;
    setStatus("loading");
    try {
      accept(await readData());
      setStatus("saved");
      setError("");
    } catch (e) {
      setError(String(e));
      setStatus("failed");
    }
  }, []);
  useEffect(() => {
    void reload();
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("yoki-study-updates");
      channel.current.onmessage = () => {
        void reload();
      };
    }
    const focus = () => {
      void reload();
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (busy.current || pending.current) e.preventDefault();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("beforeunload", leave);
    return () => {
      channel.current?.close();
      window.removeEventListener("focus", focus);
      window.removeEventListener("beforeunload", leave);
    };
  }, [reload]);
  async function commit(
    value: StudyData,
    mode: "edit" | "backup" | "restore" = "edit",
    revision = current.current?.meta.revision ?? 0,
  ) {
    if (busy.current) throw new Error("正在保存，请稍候");
    busy.current = true;
    pending.current = { data: value, revision, mode };
    accept(value);
    setStatus("saving");
    setError("");
    try {
      const saved = await saveData(value, revision, mode);
      pending.current = null;
      accept(saved);
      setStatus("saved");
      channel.current?.postMessage(saved.meta.revision);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("failed");
      throw e;
    } finally {
      busy.current = false;
    }
  }
  async function dispatch(command: StudyCommand) {
    if (!current.current || busy.current || pending.current)
      throw new Error("请先完成保存或处理失败的草稿");
    const next = execute(current.current, command);
    await commit(next);
  }
  async function exportData() {
    if (!current.current || busy.current) throw new Error("数据尚未就绪");
    downloadBackup(current.current, Boolean(pending.current));
    if (!pending.current) await commit(current.current, "backup");
  }
  return {
    data,
    status,
    error,
    dispatch,
    exportData,
    reload,
    retry: async () => {
      const p = pending.current;
      if (p) await commit(p.data, p.mode, p.revision);
      else await reload();
    },
    discard: async () => {
      pending.current = null;
      await reload();
    },
    restore: async (backup: Backup) => {
      if (pending.current) throw new Error("请先处理未保存草稿");
      await commit(backup.data, "restore");
    },
    reset: async () => {
      if (pending.current) throw new Error("请先处理未保存草稿");
      const fresh = emptyData();
      await commit(fresh);
    },
  };
}
