"use client";

import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../components/platform-shell";
import { StatusBadge } from "../components/procure-flow-widgets";
import { seedProcess } from "../lib/procure-flow-data";
import { listProcesses, loadLocalProcesses } from "../lib/platform-api";
import "../portal.css";

export default function ProcessesPage() {
  const [processes, setProcesses] = useState<ProcureFlowProcess[]>([seedProcess]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("全部");

  useEffect(() => {
    listProcesses()
      .then(setProcesses)
      .catch(() => setProcesses(loadLocalProcesses()));
  }, []);

  const filtered = useMemo(() => {
    return processes.filter((process) => {
      const queryMatched = `${process.id} ${process.agentDisplayName} ${process.currentStage} ${process.currentStatus}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const statusMatched = statusFilter === "全部" || process.currentStatus === statusFilter;
      return queryMatched && statusMatched;
    });
  }, [processes, query, statusFilter]);

  return (
    <main className="portal-shell">
      <PlatformTopbar section="统一流程" />
      <section className="page-heading">
        <div>
          <h1>统一流程列表</h1>
          <p>所有 SAP 业务 Agent 未来都走 `/agent-processes`，通过 `agentKey` 区分业务应用。</p>
        </div>
        <Link className="primary-action" href="/">
          返回工作台
        </Link>
      </section>

      <section className="list-toolbar">
        <label>
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索流程号、阶段或状态" />
        </label>
        <label>
          <Filter size={16} />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            {["全部", "Collecting", "WaitingUser", "Running", "Done", "Error"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </section>

      <section className="process-table" aria-label="统一流程列表">
        <div className="table-row table-head">
          <span>流程</span>
          <span>Agent</span>
          <span>阶段</span>
          <span>状态</span>
          <span>SAP/LLM</span>
          <span>操作</span>
        </div>
        {filtered.map((process) => {
          const sapSystem = process.context.sapSystem as { systemKey?: string } | undefined;
          const llm = process.context.llmProvider as { modelName?: string } | undefined;
          return (
            <div className="table-row" key={process.id}>
              <strong>{process.id}</strong>
              <span>{process.agentDisplayName}</span>
              <span>{process.currentStage}</span>
              <StatusBadge status={process.currentStatus} />
              <span>{sapSystem?.systemKey ?? "s4-dev-300"} / {llm?.modelName ?? "openai-compatible-model"}</span>
              <Link className="secondary-action small" href={`/processes/${process.id}`}>
                查看
              </Link>
            </div>
          );
        })}
      </section>
    </main>
  );
}
