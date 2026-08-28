"use client";

import Link from "next/link";
import { CheckCircle2, ClipboardCheck, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { PendingProcessTask } from "@sap-agents/shared";
import { PlatformTopbar } from "../components/platform-shell";
import { getStoredSession } from "../lib/auth-client";
import { listPendingTasks } from "../lib/platform-api";
import "../portal.css";

const stageLabels: Record<string, string> = {
  PR: "采购申请",
  PO: "采购订单",
  GR: "收货",
  IV: "发票校验",
  PAYMENT: "付款建议"
};

const stageGuidance: Record<string, string> = {
  PR: "请核对采购内容、数量和交期，再决定是否继续。",
  PO: "请核对供应商、价格、交期和付款条件。",
  GR: "请核对实收数量和库存影响，再确认收货。",
  IV: "请核对发票金额、税额和三单匹配差异。",
  PAYMENT: "请核对建议金额和付款日期。本系统不会直接执行付款。"
};

export default function PendingTasksPage() {
  const [tasks, setTasks] = useState<PendingProcessTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("正在读取待确认事项…");

  function loadTasks() {
    const account = getStoredSession()?.user.domainAccount;
    if (!account) {
      setNotice("登录已失效，请重新登录。");
      setLoading(false);
      return;
    }
    setLoading(true);
    listPendingTasks(account)
      .then((items) => {
        setTasks(items);
        setNotice(items.length > 0 ? `有 ${items.length} 项业务操作需要你确认。` : "当前没有待确认事项。");
      })
      .catch(() => {
        setTasks([]);
        setNotice("暂时无法读取待确认事项，请稍后重试。");
      })
      .finally(() => setLoading(false));
  }

  useEffect(loadTasks, []);

  return (
    <main className="portal-shell">
      <PlatformTopbar section="待我确认" />
      <section className="page-heading">
        <div>
          <span className="small-label">我的待办</span>
          <h1>待我确认</h1>
          <p>重要业务操作会先停在这里，确认前可以回到流程中修改业务信息。</p>
        </div>
        <button className="secondary-action" type="button" onClick={loadTasks} disabled={loading}>
          <RefreshCw size={16} />
          刷新
        </button>
      </section>

      <div className="access-notice" aria-live="polite">{notice}</div>

      <section className="pending-task-list" aria-label="待确认事项列表">
        {tasks.map((task) => (
          <article className="pending-task-card" key={task.processId}>
            <div className="pending-task-icon"><ClipboardCheck size={20} /></div>
            <div className="pending-task-copy">
              <span>{stageLabels[task.stage] ?? "业务操作"}</span>
              <strong>{task.title || `${stageLabels[task.stage] ?? "业务"}待确认`}</strong>
              <p>{stageGuidance[task.stage] ?? "请核对页面中的业务影响后再确认。"}</p>
              <small>确认前仍可返回流程修改业务信息</small>
            </div>
            <Link className="primary-action" href={`/agents/procure-flow/processes/${task.processId}?panel=confirm`}>
              查看并确认
            </Link>
          </article>
        ))}
        {!loading && tasks.length === 0 ? (
          <div className="tasks-empty-state">
            <CheckCircle2 size={30} />
            <strong>当前没有待确认事项</strong>
            <p>新的收货、发票校验或付款建议需要确认时，会显示在这里。</p>
            <Link className="secondary-action" href="/processes">查看我的流程</Link>
          </div>
        ) : null}
      </section>
    </main>
  );
}
