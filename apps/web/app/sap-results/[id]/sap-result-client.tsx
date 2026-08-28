"use client";

import Link from "next/link";
import { CheckCircle2, FileText, Info, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { BusinessResultCard, DocumentStrip, StageTimeline } from "../../components/procure-flow-widgets";
import { findLatestResult, seedProcess, stageMeta } from "../../lib/procure-flow-data";
import { getProcess, loadLocalProcess, PlatformApiError } from "../../lib/platform-api";
import "../../portal.css";

export default function SapResultClient({ id }: { id: string }) {
  const [process, setProcess] = useState<ProcureFlowProcess>(seedProcess);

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

  const resultStage = useMemo(() => findLatestResult(process), [process]);
  const result = process.stages[resultStage]?.sapResult;
  const isPayment = resultStage === "PAYMENT";

  return (
    <main className="portal-shell">
      <PlatformTopbar section="处理结果" />
      <section className="page-heading">
        <div>
          <h1>{isPayment ? "付款建议状态已生成" : `${stageMeta[resultStage].label}结果摘要`}</h1>
          <p>查看业务单据、处理结果和下一步建议。需要排查问题时，可由管理员查看技术记录。</p>
        </div>
        <Link className="secondary-action" href={`/agents/procure-flow/processes/${process.id}`}>
          返回采购工作台
        </Link>
      </section>

      <section className="workspace result-workspace">
        <section className="process-panel">
          <StageTimeline process={process} />
          <DocumentStrip process={process} />
          <div className="result-grid">
            <div className="result-card primary-result">
              <CheckCircle2 size={22} />
              <span>业务对象</span>
              <strong>{result?.businessObjectType ?? resultStage}</strong>
              <small>{stageMeta[resultStage].label}</small>
            </div>
            <div className="result-card">
              <FileText size={22} />
              <span>单据/建议号</span>
              <strong>{result?.documentNumber ?? "待生成"}</strong>
              <small>{result?.documentYear ?? "演示环境"}</small>
            </div>
            <div className="result-card">
              <ShieldCheck size={22} />
              <span>处理方式</span>
              <strong>{isPayment ? "生成付款建议" : "业务处理已完成"}</strong>
              <small>{isPayment ? "后续仍需按财务流程确认" : "处理结果已记录"}</small>
            </div>
          </div>
          <div className="return-panel">
            <div className="panel-heading">
              <Info size={18} />
              <span>业务系统反馈</span>
            </div>
            {(result?.messages ?? [{ type: "I", message: "等待业务系统反馈" }]).map((message, index) => (
              <div className="return-row" key={`${message.type}-${index}`}>
                <strong>{message.type}</strong>
                <span>{message.id ?? "ZAGENT"}</span>
                <p>{message.message}</p>
              </div>
            ))}
          </div>
        </section>
        <aside className="decision-panel">
          <div className="confirm-box">
            <h2>下一步建议</h2>
            {isPayment ? (
              <p>付款建议已生成，下一步由财务人员按照现有付款流程继续确认。本平台不会直接执行付款。</p>
            ) : (
              <p>当前阶段已完成，可以返回流程详情继续推进下一阶段，或等待高风险节点人工确认。</p>
            )}
            <Link className="primary-action" href={`/agents/procure-flow/processes/${process.id}`}>
              返回采购工作台
            </Link>
          </div>
          <BusinessResultCard process={process} />
        </aside>
      </section>
    </main>
  );
}
