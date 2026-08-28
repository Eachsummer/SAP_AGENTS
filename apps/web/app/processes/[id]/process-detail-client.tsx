"use client";

import Link from "next/link";
import { ArrowRight, MessageSquareText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { ConfirmationPanel, DocumentStrip, ProcessMetrics, StageTimeline } from "../../components/procure-flow-widgets";
import { advanceDemoProcessToNextStage, completeCurrentStageForDemo, seedProcess, stageMeta } from "../../lib/procure-flow-data";
import {
  advanceProcess,
  confirmProcess,
  createConfirmationRequest,
  describePlatformApiError,
  getProcess,
  loadLocalProcess,
  PlatformApiError,
  type ConfirmationRequest
} from "../../lib/platform-api";
import "../../portal.css";

export default function ProcessDetailClient({ id }: { id: string }) {
  const [process, setProcess] = useState<ProcureFlowProcess>(seedProcess);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("正在读取流程状态");
  const confirmationRequestRef = useRef<ConfirmationRequest | null>(null);

  useEffect(() => {
    confirmationRequestRef.current = null;
  }, [process.id, process.currentStage, process.stages[process.currentStage]?.confirmation?.previewVersion]);

  useEffect(() => {
    if (id === seedProcess.id) {
      setProcess(loadLocalProcess(id) ?? seedProcess);
      setNotice("当前显示内置演示流程。");
      return;
    }
    getProcess(id)
      .then((item) => {
        setProcess(item);
        setNotice("流程信息已更新。");
      })
      .catch((error: unknown) => {
        if (error instanceof PlatformApiError && error.network) {
          const local = loadLocalProcess(id);
          if (local) setProcess(local);
          setNotice(local ? "暂时无法连接服务，当前显示最近保存的流程信息。" : "暂时无法连接服务，请稍后重试。");
          return;
        }
        setNotice("暂时无法读取该流程，请返回列表后重试。");
      });
  }, [id]);

  async function runAdvance() {
    setBusy(true);
    try {
      if (process.id === seedProcess.id) {
        const local = advanceDemoProcessToNextStage(process);
        setProcess(local);
        setNotice(`演示流程已推进到${stageMeta[local.currentStage].label}。`);
        return;
      }
      const next = await advanceProcess(process.id);
      setProcess(next);
      setNotice(`流程已推进到${stageMeta[next.currentStage].label}。`);
    } catch (error) {
      setNotice(describePlatformApiError(error, "推进流程"));
    } finally {
      setBusy(false);
    }
  }

  async function runConfirm() {
    setBusy(true);
    try {
      if (process.id === seedProcess.id) {
        const local = completeCurrentStageForDemo(process);
        setProcess(local);
        setNotice(`${stageMeta[local.currentStage].label}演示确认已完成。`);
        return;
      }
      const request =
        confirmationRequestRef.current ??
        createConfirmationRequest(process, { comment: "用户已在流程详情页确认当前业务信息" });
      confirmationRequestRef.current = request;
      const next = await confirmProcess(process.id, request);
      setProcess(next);
      setNotice(`${stageMeta[next.currentStage].label}已确认完成。`);
    } catch (error) {
      setNotice(describePlatformApiError(error, "确认执行"));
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
          <Link className="primary-action" href={`/agents/procure-flow/processes/${process.id}`}>
            在采购工作台继续
          </Link>
        </div>
      </section>

      <section className="workspace detail-workspace">
        <section className="process-panel">
          <div className="detail-title">
            <span className="small-label">当前业务阶段</span>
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
