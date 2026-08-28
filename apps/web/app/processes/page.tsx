"use client";

import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "../components/platform-shell";
import { StatusBadge } from "../components/procure-flow-widgets";
import { stageMeta } from "../lib/procure-flow-data";
import { listProcesses, loadLocalProcesses, PlatformApiError } from "../lib/platform-api";
import { getPrimaryAction } from "../lib/procure-flow-workbench-state";
import "../portal.css";

export default function ProcessesPage() {
  const [processes, setProcesses] = useState<ProcureFlowProcess[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("全部");

  useEffect(() => {
    listProcesses()
      .then(setProcesses)
      .catch((error: unknown) =>
        setProcesses(error instanceof PlatformApiError && error.network ? loadLocalProcesses() : [])
      );
  }, []);

  const filtered = useMemo(() => {
    return processes.filter((process) => {
      const queryMatched = `${process.id} ${process.userMessage ?? ""} ${stageMeta[process.currentStage].label}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const statusMatched = statusFilter === "全部" || process.overallStatus === statusFilter;
      return queryMatched && statusMatched;
    });
  }, [processes, query, statusFilter]);

  return (
    <main className="portal-shell">
      <PlatformTopbar section="我的流程" />
      <section className="page-heading">
        <div>
          <h1>我的流程</h1>
          <p>查找业务流程、查看当前进度，并从上次停下的位置继续处理。</p>
        </div>
        <Link className="primary-action" href="/">
          返回我的工作台
        </Link>
      </section>

      <section className="list-toolbar">
        <label>
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索业务内容、流程号或阶段" />
        </label>
        <label>
          <Filter size={16} />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            {[
              ["全部", "全部"],
              ["NeedsInput", "待补充"],
              ["NeedsConfirmation", "待我确认"],
              ["InProgress", "处理中"],
              ["Completed", "已完成"],
              ["Error", "需要处理"]
            ].map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      </section>

      <section className="process-table" aria-label="我的流程列表">
        <div className="table-row table-head">
          <span>流程</span>
          <span>阶段</span>
          <span>状态</span>
          <span>下一步</span>
          <span>操作</span>
        </div>
        {filtered.map((process) => {
          return (
            <div className="table-row" key={process.id}>
              <div className="process-name-cell">
                <strong>{process.userMessage || "采购到付款流程"}</strong>
              </div>
              <span>{stageMeta[process.currentStage].label}</span>
              <StatusBadge status={process.overallStatus} />
              <span>{getPrimaryAction(process).label}</span>
              <Link className="secondary-action small" href={`/agents/procure-flow/processes/${process.id}`}>
                继续处理
              </Link>
            </div>
          );
        })}
        {filtered.length === 0 ? <div className="empty-list-message">没有找到符合条件的流程。</div> : null}
      </section>
    </main>
  );
}
