"use client";

import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../../components/platform-shell";
import { StageTimeline } from "../../../components/procure-flow-widgets";
import { completeCurrentStageForDemo, getStageDraftFields, seedProcess, stageMeta } from "../../../lib/procure-flow-data";
import {
  confirmProcess,
  createConfirmationRequest,
  describePlatformApiError,
  getProcess,
  loadLocalProcess,
  PlatformApiError,
  type ConfirmationRequest
} from "../../../lib/platform-api";
import "../../../portal.css";

export default function ConfirmClient({ id }: { id: string }) {
  const [process, setProcess] = useState<ProcureFlowProcess>(seedProcess);
  const [comment, setComment] = useState("确认由本人负责执行该高影响动作。");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("等待确认");
  const confirmationRequestRef = useRef<ConfirmationRequest | null>(null);

  useEffect(() => {
    if (id === seedProcess.id) {
      setProcess(loadLocalProcess(id) ?? seedProcess);
      return;
    }
    getProcess(id)
      .then(setProcess)
      .catch((error: unknown) => {
        if (error instanceof PlatformApiError && error.network) {
          const local = loadLocalProcess(id);
          if (local) setProcess(local);
        }
      });
  }, [id]);

  const current = process.stages[process.currentStage];
  const waiting = process.currentStatus === "WaitingUser" && current?.confirmation?.status === "pending";
  const preview = current?.confirmation?.preview ?? current?.input ?? {};
  const fieldLabels = new Map(getStageDraftFields(process.currentStage).map((field) => [field.key, field.label]));

  useEffect(() => {
    confirmationRequestRef.current = null;
  }, [process.id, process.currentStage, current?.confirmation?.previewVersion]);

  async function runConfirm() {
    setBusy(true);
    try {
      if (process.id === seedProcess.id) {
        const local = completeCurrentStageForDemo(process);
        setProcess(local);
        setNotice(`${local.currentStage} 已本地确认完成。`);
        return;
      }
      const request = confirmationRequestRef.current ?? createConfirmationRequest(process, { comment });
      confirmationRequestRef.current = request;
      const next = await confirmProcess(process.id, request);
      setProcess(next);
      setNotice(`${stageMeta[next.currentStage].label}已完成，处理结果已记录。`);
    } catch (error) {
      setNotice(`${describePlatformApiError(error, "确认执行")} 当前流程状态未改变。`);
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
          <p>请先核对本次操作的业务影响。确认记录会随流程保留，重要操作不能跳过人工确认。</p>
        </div>
        <Link className="secondary-action" href={`/agents/procure-flow/processes/${process.id}`}>
          返回采购工作台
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
              <div className="draft-field-list">
                {Object.entries(preview).map(([key, value]) => (
                  <div className="draft-field-row" key={key}>
                    <span>{fieldLabels.get(key) ?? "业务信息"}</span>
                    <strong>{formatPreviewValue(value)}</strong>
                  </div>
                ))}
              </div>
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
        </aside>
      </section>
    </main>
  );
}

function formatPreviewValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "待补充";
  if (typeof value === "boolean") return value ? "是" : "否";
  return String(value);
}
