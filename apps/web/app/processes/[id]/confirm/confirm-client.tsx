"use client";

import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../../components/platform-shell";
import { ExecutionConsole, StageTimeline } from "../../../components/procure-flow-widgets";
import { completeCurrentStageForDemo, seedProcess, stageMeta } from "../../../lib/procure-flow-data";
import { confirmProcess, getProcess, loadLocalProcess, persistProcess } from "../../../lib/platform-api";
import "../../../portal.css";

export default function ConfirmClient({ id }: { id: string }) {
  const [process, setProcess] = useState<ProcureFlowProcess>(seedProcess);
  const [comment, setComment] = useState("确认由本人负责执行该高影响动作。");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("等待确认");

  useEffect(() => {
    if (id === seedProcess.id) {
      setProcess(loadLocalProcess(id));
      return;
    }
    getProcess(id)
      .then(setProcess)
      .catch(() => setProcess(loadLocalProcess(id)));
  }, [id]);

  const current = process.stages[process.currentStage];
  const waiting = process.currentStatus === "WaitingUser" && current?.confirmation?.status === "pending";

  async function runConfirm() {
    setBusy(true);
    try {
      if (process.id === seedProcess.id) {
        const local = persistProcess(completeCurrentStageForDemo(process));
        setProcess(local);
        setNotice(`${local.currentStage} 已本地确认完成。`);
        return;
      }
      const next = await confirmProcess(process.id, { confirmedBy: "corp\\demo.user", comment });
      setProcess(next);
      setNotice(`${next.currentStage} 已完成，SAP RETURN 已记录。`);
    } catch {
      setNotice("确认失败：请检查 API 是否启动，或流程是否仍处于 WaitingUser。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="portal-shell">
      <PlatformTopbar section="人工确认" />
      <section className="page-heading">
        <div>
          <h1>高影响动作，先确认再执行</h1>
          <p>确认页负责权责边界。前端不展示裸 BAPI/RFC，也不允许通过聊天绕过人工确认。</p>
        </div>
        <Link className="secondary-action" href={`/processes/${process.id}`}>
          返回详情
        </Link>
      </section>
      <section className="workspace confirm-workspace">
        <section className="process-panel">
          <StageTimeline process={process} />
          <div className="confirm-review">
            <div>
              <span className="small-label">当前阶段</span>
              <h2>{process.currentStage} / {stageMeta[process.currentStage].label}</h2>
              <p>{current?.confirmation?.requiredReason ?? "当前流程不需要人工确认。"}</p>
            </div>
            <div className="draft-box">
              <span className="small-label">提交前预览</span>
              <pre>{JSON.stringify(current?.confirmation?.preview ?? current?.input ?? {}, null, 2)}</pre>
            </div>
          </div>
        </section>
        <aside className="decision-panel">
          <div className="panel-heading">
            <ShieldCheck size={18} />
            <span>权责确认</span>
          </div>
          <div className="confirm-box warning-box">
            <h2>{waiting ? "等待你确认" : "当前无需确认"}</h2>
            <p>{notice}</p>
            <label className="composer compact">
              <span>确认备注</span>
              <textarea value={comment} onChange={(event) => setComment(event.target.value)} />
            </label>
            <button className="primary-action" onClick={runConfirm} disabled={busy || !waiting}>
              {busy ? "执行中" : "确认执行"}
              <CheckCircle2 size={16} />
            </button>
            {process.currentStatus === "Done" ? (
              <Link className="secondary-action" href={`/sap-results/${process.id}`}>
                查看 SAP 结果
              </Link>
            ) : null}
          </div>
          <ExecutionConsole process={process} />
        </aside>
      </section>
    </main>
  );
}
