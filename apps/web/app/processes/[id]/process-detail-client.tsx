"use client";

import Link from "next/link";
import { ArrowRight, MessageSquareText } from "lucide-react";
import { useEffect, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { ConfirmationPanel, DocumentStrip, ProcessMetrics, StageTimeline } from "../../components/procure-flow-widgets";
import { advanceDemoProcessToNextStage, completeCurrentStageForDemo, seedProcess, stageMeta } from "../../lib/procure-flow-data";
import { advanceProcess, confirmProcess, getProcess, loadLocalProcess, persistProcess } from "../../lib/platform-api";
import "../../portal.css";

export default function ProcessDetailClient({ id }: { id: string }) {
  const [process, setProcess] = useState<ProcureFlowProcess>(seedProcess);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("正在读取流程状态");

  useEffect(() => {
    if (id === seedProcess.id) {
      setProcess(loadLocalProcess(id));
      setNotice("当前显示内置演示流程。");
      return;
    }
    getProcess(id)
      .then((item) => {
        setProcess(item);
        setNotice("已从平台 API 读取流程。");
      })
      .catch(() => {
        setProcess(loadLocalProcess(id));
        setNotice("API 暂不可用，当前显示本地流程快照。");
      });
  }, [id]);

  async function runAdvance() {
    setBusy(true);
    try {
      if (process.id === seedProcess.id) {
        const local = persistProcess(advanceDemoProcessToNextStage(process));
        setProcess(local);
        setNotice(`已本地推进到 ${local.currentStage}.${local.currentStatus}`);
        return;
      }
      const next = await advanceProcess(process.id);
      setProcess(next);
      setNotice(`已推进到 ${next.currentStage}.${next.currentStatus}`);
    } catch {
      const local = persistProcess(advanceDemoProcessToNextStage(process));
      setProcess(local);
      setNotice(`API 暂不可用，已用本地 demo 推进到 ${local.currentStage}.${local.currentStatus}`);
    } finally {
      setBusy(false);
    }
  }

  async function runConfirm() {
    setBusy(true);
    try {
      if (process.id === seedProcess.id) {
        const local = persistProcess(completeCurrentStageForDemo(process));
        setProcess(local);
        setNotice(`${local.currentStage} 已本地确认完成。`);
        return;
      }
      const next = await confirmProcess(process.id, { confirmedBy: "corp\\demo.user", comment: "流程详情页确认执行 mock" });
      setProcess(next);
      setNotice(`${next.currentStage} 已确认完成。`);
    } catch {
      const local = persistProcess(completeCurrentStageForDemo(process));
      setProcess(local);
      setNotice(`API 暂不可用，已用本地 demo 确认 ${local.currentStage}。`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="portal-shell">
      <PlatformTopbar section={process.id} />
      <section className="page-heading">
        <div>
          <h1>流程详情</h1>
          <p>{notice}</p>
        </div>
        <div className="button-row">
          <Link className="secondary-action" href="/processes">
            返回列表
          </Link>
          {process.currentStatus === "WaitingUser" ? (
            <Link className="primary-action" href={`/processes/${process.id}/confirm`}>
              查看确认
            </Link>
          ) : (
            <button className="primary-action" onClick={runAdvance} disabled={busy || process.currentStatus !== "Done" || process.currentStage === "PAYMENT"}>
              推进下一阶段
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </section>

      <section className="workspace detail-workspace">
        <section className="process-panel">
          <div className="detail-title">
            <span className="small-label">agentKey: {process.agentKey}</span>
            <h2>{stageMeta[process.currentStage].label}</h2>
            <p>{stageMeta[process.currentStage].description}</p>
          </div>
          <StageTimeline process={process} />
          <ProcessMetrics process={process} />
          <DocumentStrip process={process} />
          <div className="activity-panel">
            <div className="panel-heading">
              <MessageSquareText size={18} />
              <span>流程消息</span>
            </div>
            {(process.auditLog.length > 0 ? process.auditLog : ["等待流程事件"]).slice(-6).map((item) => (
              <div className="activity-row" key={item}>
                {item}
              </div>
            ))}
          </div>
        </section>
        <ConfirmationPanel process={process} busy={busy} onAdvance={runAdvance} onConfirm={runConfirm} />
      </section>
    </main>
  );
}
