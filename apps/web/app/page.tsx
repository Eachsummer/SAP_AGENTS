"use client";

import Link from "next/link";
import { Activity, ArrowRight, Boxes, Clock3, Database, ListChecks, Settings2, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { PlatformConfigSummary, ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "./components/platform-shell";
import { StatusBadge } from "./components/procure-flow-widgets";
import { agentCatalog, seedProcess } from "./lib/procure-flow-data";
import { seedPlatformConfig } from "./lib/platform-config-data";
import { getPlatformConfig, listProcesses, loadLocalProcesses } from "./lib/platform-api";
import "./portal.css";

export default function PlatformWorkbenchPage() {
  const [processes, setProcesses] = useState<ProcureFlowProcess[]>([seedProcess]);
  const [config, setConfig] = useState<PlatformConfigSummary>(seedPlatformConfig);
  const [apiNotice, setApiNotice] = useState("平台工作台已加载，启动 API 后会自动读取 /agent-processes 与 /platform-config。");

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([listProcesses(), getPlatformConfig()]).then(([processResult, configResult]) => {
      if (!mounted) return;
      if (processResult.status === "fulfilled") {
        setProcesses(processResult.value.length > 0 ? processResult.value : loadLocalProcesses());
      } else {
        setProcesses(loadLocalProcesses());
      }
      if (configResult.status === "fulfilled") {
        setConfig(configResult.value);
      }
      setApiNotice(processResult.status === "fulfilled" ? "已连接平台 API：/agent-processes" : "API 暂不可用，当前显示本地演示数据。");
    });
    return () => {
      mounted = false;
    };
  }, []);

  const pendingCount = useMemo(() => processes.filter((item) => item.currentStatus === "WaitingUser").length, [processes]);
  const errorCount = useMemo(() => processes.filter((item) => item.currentStatus === "Error").length, [processes]);
  const doneCount = useMemo(() => processes.filter((item) => item.currentStatus === "Done").length, [processes]);

  return (
    <main className="portal-shell">
      <PlatformTopbar section="平台工作台" />
      <section className="platform-overview">
        <div className="overview-copy">
          <h1>SAP Agent Platform 工作台</h1>
          <p>统一承载多个 SAP 业务 Agent，沉淀流程、确认、审计、配置和 SAP Tool 边界。ProcureFlow 是第一个可运行的业务应用。</p>
        </div>
        <div className="overview-actions">
          <span>{apiNotice}</span>
          <div className="button-row">
            <Link className="primary-action" href="/agents/procure-flow">
              进入 ProcureFlow
              <ArrowRight size={16} />
            </Link>
            <Link className="secondary-action" href="/processes">
              查看统一流程
            </Link>
          </div>
        </div>
      </section>

      <section className="platform-dashboard">
        <section className="agent-catalog-panel platform-agents">
          <div className="panel-heading">
            <Boxes size={18} />
            <span>Agent 应用目录</span>
          </div>
          <div className="agent-card-list platform-agent-list">
            {agentCatalog.map((agent) => {
              const active = agent.agentKey === "procure-flow";
              const content = (
                <>
                  <span>{agent.title}</span>
                  <strong>{agent.name}</strong>
                  <small>{agent.description}</small>
                  <em>{active ? "已接入 / 可运行" : `${agent.status} / 规划中`}</em>
                </>
              );
              return active ? (
                <Link className="agent-card selected" href="/agents/procure-flow" key={agent.agentKey}>
                  {content}
                </Link>
              ) : (
                <div className="agent-card disabled-card" key={agent.agentKey}>
                  {content}
                </div>
              );
            })}
          </div>
        </section>

        <section className="platform-main-panel">
          <div className="panel-heading">
            <Activity size={18} />
            <span>平台运行概览</span>
          </div>
          <div className="platform-metric-grid">
            <div className="summary-card">
              <span>待人工确认</span>
              <strong>{pendingCount}</strong>
              <small>GR、IV、付款建议等高影响动作。</small>
            </div>
            <div className="summary-card">
              <span>已完成阶段</span>
              <strong>{doneCount}</strong>
              <small>Mock-first 流程结果可追踪。</small>
            </div>
            <div className="summary-card">
              <span>异常流程</span>
              <strong>{errorCount}</strong>
              <small>业务错误会进入 Error 并保留解释。</small>
            </div>
          </div>

          <div className="process-mini-list platform-processes">
            <div className="panel-heading">
              <ListChecks size={18} />
              <span>最近流程</span>
            </div>
            {processes.slice(0, 5).map((process) => (
              <Link className="platform-process-row" href={`/processes/${process.id}`} key={process.id}>
                <span>{process.id}</span>
                <strong>{process.agentDisplayName}</strong>
                <em>{process.currentStage}</em>
                <StatusBadge status={process.currentStatus} />
              </Link>
            ))}
          </div>
        </section>

        <aside className="platform-side-panel">
          <div className="connection-card">
            <div className="panel-heading">
              <ShieldCheck size={18} />
              <span>系统状态</span>
            </div>
            <div className="system-status-list">
              <div className="system-status-item">
                <Sparkles size={17} />
                <div>
                  <strong>SAP：{config.sapSystem.systemKey}</strong>
                  <span>{config.sapSystem.useMockTools ? "Mock Tools 已启用" : "DEV/Sandbox 连接模式"} / Client {config.sapSystem.client}</span>
                </div>
              </div>
              <div className="system-status-item">
                <Clock3 size={17} />
                <div>
                  <strong>LLM：{config.llmProvider.modelName}</strong>
                  <span>{config.llmProvider.apiKeyRef}，不展示明文 API key。</span>
                </div>
              </div>
              <div className="system-status-item">
                <Database size={17} />
                <div>
                  <strong>持久化：AgentProcessStore</strong>
                  <span>本地 memory，Docker/DEV 可启用 Prisma/PostgreSQL。</span>
                </div>
              </div>
            </div>
          </div>

          <div className="process-mini-list">
            <div className="panel-heading">
              <Settings2 size={18} />
              <span>快捷入口</span>
            </div>
            <Link className="quick-link-row" href="/agents/procure-flow">
              <strong>打开 SAP ProcureFlow Agent</strong>
              <span>进入采购到付款业务工作台</span>
            </Link>
            <Link className="quick-link-row" href="/processes">
              <strong>查看统一流程</strong>
              <span>按状态、阶段、流程号检索</span>
            </Link>
            <Link className="quick-link-row" href="/admin">
              <strong>系统配置</strong>
              <span>SAP 与内部 LLM summary</span>
            </Link>
          </div>
        </aside>
      </section>
    </main>
  );
}
