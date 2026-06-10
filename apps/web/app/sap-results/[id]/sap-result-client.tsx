"use client";

import Link from "next/link";
import { CheckCircle2, FileText, Info, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../../components/platform-shell";
import { DocumentStrip, ExecutionConsole, StageTimeline } from "../../components/procure-flow-widgets";
import { findLatestResult, seedProcess, stageMeta } from "../../lib/procure-flow-data";
import { getProcess, loadLocalProcess } from "../../lib/platform-api";
import "../../portal.css";

export default function SapResultClient({ id }: { id: string }) {
  const [process, setProcess] = useState<ProcureFlowProcess>(seedProcess);

  useEffect(() => {
    if (id === seedProcess.id) {
      setProcess(loadLocalProcess(id));
      return;
    }
    getProcess(id)
      .then(setProcess)
      .catch(() => setProcess(loadLocalProcess(id)));
  }, [id]);

  const resultStage = useMemo(() => findLatestResult(process), [process]);
  const result = process.stages[resultStage]?.sapResult;
  const isPayment = resultStage === "PAYMENT";

  return (
    <main className="portal-shell">
      <PlatformTopbar section="SAP 结果" />
      <section className="page-heading">
        <div>
          <h1>{isPayment ? "付款建议状态已生成" : `${stageMeta[resultStage].label}结果摘要`}</h1>
          <p>结果页展示业务摘要、标准化 RETURN 和下一步建议，不展示裸 XML，不替代 SAP GUI 的完整维护界面。</p>
        </div>
        <Link className="secondary-action" href={`/processes/${process.id}`}>
          返回流程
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
              <small>{result?.documentYear ?? "DEV/Sandbox mock"}</small>
            </div>
            <div className="result-card">
              <ShieldCheck size={22} />
              <span>边界</span>
              <strong>{isPayment ? "只做建议" : "Tool 内执行"}</strong>
              <small>{isPayment ? "不代表真实付款执行" : "成功后再处理 COMMIT"}</small>
            </div>
          </div>
          <div className="return-panel">
            <div className="panel-heading">
              <Info size={18} />
              <span>SAP RETURN 消息</span>
            </div>
            {(result?.messages ?? [{ type: "I", message: "等待 SAP RETURN" }]).map((message, index) => (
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
              <p>付款建议已生成，下一步由财务或既有付款流程继续确认。平台仅跟踪 proposal/status，不直接执行真实付款。</p>
            ) : (
              <p>当前阶段已完成，可以返回流程详情继续推进下一阶段，或等待高风险节点人工确认。</p>
            )}
            <Link className="primary-action" href={`/processes/${process.id}`}>
              继续流程
            </Link>
          </div>
          <ExecutionConsole process={process} />
        </aside>
      </section>
    </main>
  );
}
