"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  Boxes,
  Clock3,
  Database,
  FileStack,
  ListChecks,
  PackageCheck,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Sparkles
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { PlatformConfigSummary, ProcureFlowProcess } from "@sap-agents/shared";
import { PlatformTopbar } from "./components/platform-shell";
import { getStoredSession, isAdminSession } from "./lib/auth-client";
import { StatusBadge } from "./components/procure-flow-widgets";
import { agentCatalog, stageMeta } from "./lib/procure-flow-data";
import { seedPlatformConfig } from "./lib/platform-config-data";
import { getPlatformConfig, listProcesses, loadLocalProcesses, PlatformApiError } from "./lib/platform-api";
import "./portal.css";

export default function PlatformWorkbenchPage() {
  const [processes, setProcesses] = useState<ProcureFlowProcess[]>([]);
  const [config, setConfig] = useState<PlatformConfigSummary>(seedPlatformConfig);
  const [apiNotice, setApiNotice] = useState("正在同步你的业务流程。");
  const [accessNotice, setAccessNotice] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let mounted = true;
    const session = getStoredSession();
    const admin = isAdminSession(session);
    setIsAdmin(admin);
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("denied") === "admin") {
        setAccessNotice("该页面仅供管理员使用，你可以继续发起采购需求或处理自己的流程。");
    }
    const configPromise = admin ? getPlatformConfig() : Promise.resolve<PlatformConfigSummary | null>(null);
    Promise.allSettled([listProcesses(), configPromise]).then(([processResult, configResult]) => {
      if (!mounted) return;
      if (processResult.status === "fulfilled") {
        setProcesses(processResult.value);
      } else {
        setProcesses(
          processResult.reason instanceof PlatformApiError && processResult.reason.network
            ? loadLocalProcesses()
            : []
        );
      }
      if (configResult.status === "fulfilled" && configResult.value) {
        setConfig(configResult.value);
      }
      setApiNotice(
        processResult.status === "fulfilled"
          ? admin
            ? "业务流程和管理员配置已同步。"
            : "业务流程已更新。"
          : processResult.reason instanceof PlatformApiError && !processResult.reason.network
            ? "暂时无法读取流程，请重新登录或稍后重试。"
            : "网络连接异常，当前显示最近保存的流程。"
      );
    });
    return () => {
      mounted = false;
    };
  }, []);

  const pendingCount = useMemo(() => processes.filter((item) => item.overallStatus === "NeedsConfirmation").length, [processes]);
  const inProgressCount = useMemo(
    () => processes.filter((item) => ["Draft", "NeedsInput", "InProgress"].includes(item.overallStatus)).length,
    [processes]
  );
  const errorCount = useMemo(() => processes.filter((item) => item.overallStatus === "Error").length, [processes]);
  const doneCount = useMemo(() => processes.filter((item) => item.overallStatus === "Completed").length, [processes]);

  return (
    <main className="portal-shell">
      <PlatformTopbar section={isAdmin ? "管理工作台" : "我的工作台"} />
      <section className="platform-overview">
        <div className="overview-copy">
          <h1>{isAdmin ? "业务管理工作台" : "我的智能业务工作台"}</h1>
          <p>{isAdmin ? "统一查看业务应用、处理进度、待确认事项和系统运行状态。" : "从一个入口使用不同业务应用，继续处理中事项，并在重要操作前完成确认。"}</p>
          {accessNotice ? <div className="access-notice">{accessNotice}</div> : null}
        </div>
        <div className="overview-actions">
          <span>{apiNotice}</span>
          <div className="button-row">
            <Link className="primary-action" href="/agents/procure-flow">
              进入采购到付款
              <ArrowRight size={16} />
            </Link>
            <Link className="secondary-action" href="/processes">
              查看我的流程
            </Link>
          </div>
        </div>
      </section>

      <section className="platform-apps" aria-labelledby="platform-apps-title">
        <div className="platform-apps-heading">
          <div>
            <span className="small-label">业务应用</span>
            <h2 id="platform-apps-title">从采购到付款开始，逐步覆盖更多业务场景</h2>
          </div>
          <p>本次试点只开放采购到付款流程，其余应用用于展示平台后续扩展方向。</p>
        </div>
        <div className="platform-app-grid">
          {agentCatalog.map((agent) => {
            const active = agent.agentKey === "procure-flow";
            const Icon = getAgentIcon(agent.agentKey);
            const content = (
              <>
                <div className="platform-app-card-head">
                  <span className="platform-app-icon" aria-hidden="true"><Icon size={20} /></span>
                  <span className={active ? "app-availability active" : "app-availability"}>{agent.status}</span>
                </div>
                <div className="platform-app-copy">
                  <strong>{agent.title}</strong>
                  <span>{agent.name}</span>
                </div>
                <p>{agent.description}</p>
                <div className="platform-app-card-foot">
                  <span>{active ? "进入应用" : "暂未开放"}</span>
                  {active ? <ArrowRight size={16} /> : <Clock3 size={15} />}
                </div>
              </>
            );

            return active ? (
              <Link className="platform-app-card active" href="/agents/procure-flow" key={agent.agentKey}>
                {content}
              </Link>
            ) : (
              <article className="platform-app-card planned" aria-disabled="true" key={agent.agentKey}>
                {content}
              </article>
            );
          })}
        </div>
      </section>

      <section className={isAdmin ? "platform-dashboard" : "platform-dashboard user-dashboard"}>
        <section className="platform-main-panel">
          <div className="panel-heading">
            <Activity size={18} />
            <span>{isAdmin ? "平台运行概览" : "我的事项"}</span>
          </div>
          <div className="platform-metric-grid">
            <div className="summary-card">
              <span>待我确认</span>
              <strong>{pendingCount}</strong>
              <small>确认前可以检查并修改本阶段业务信息。</small>
            </div>
            <div className="summary-card">
              <span>{isAdmin ? "已完成流程" : "处理中"}</span>
              <strong>{isAdmin ? doneCount : inProgressCount}</strong>
              <small>{isAdmin ? "业务结果和后续动作可追踪。" : "继续补充信息或推进下一业务阶段。"}</small>
            </div>
            <div className="summary-card">
              <span>需要处理</span>
              <strong>{errorCount}</strong>
              <small>查看原因并按页面建议修正后重试。</small>
            </div>
          </div>

          <div className="process-mini-list platform-processes">
            <div className="panel-heading">
              <ListChecks size={18} />
              <span>最近处理</span>
            </div>
            {processes.length > 0 ? processes.slice(0, 5).map((process) => (
                <Link className="platform-process-row" href={`/agents/procure-flow/processes/${process.id}`} key={process.id}>
                  <span title={process.userMessage}>{process.userMessage || "采购到付款流程"}</span>
                  <strong>采购流程</strong>
                  <em>{stageMeta[process.currentStage].label}</em>
                  <StatusBadge status={process.overallStatus} />
                </Link>
              )) : (
                <div className="empty-list-message">还没有采购流程。你可以从一句采购需求开始。</div>
              )}
          </div>
        </section>

        <aside className="platform-side-panel">
          {isAdmin ? <div className="connection-card">
            <div className="panel-heading">
              <ShieldCheck size={18} />
              <span>系统状态</span>
            </div>
            <div className="system-status-list">
              <div className="system-status-item">
                <Sparkles size={17} />
                <div>
                  <strong>业务系统：{config.sapSystem.displayName}</strong>
                  <span>{config.sapSystem.useMockTools ? "当前使用演示数据，不会写入正式系统" : "当前业务系统连接已启用"}</span>
                </div>
              </div>
              <div className="system-status-item">
                <Clock3 size={17} />
                <div>
                  <strong>智能服务：已配置</strong>
                  <span>用于理解业务需求、整理信息并生成处理说明。</span>
                </div>
              </div>
              <div className="system-status-item">
                <Database size={17} />
                <div>
                  <strong>流程记录：正常</strong>
                  <span>业务进度、确认过程和处理结果均可追踪。</span>
                </div>
              </div>
            </div>
          </div> : (
            <div className="connection-card">
              <div className="panel-heading">
                <ShieldCheck size={18} />
                <span>业务安全边界</span>
              </div>
              <p>收货、发票校验和付款建议会在处理前等待你的确认。付款阶段只生成建议并跟踪状态。</p>
            </div>
          )}

          <div className="process-mini-list">
            <div className="panel-heading">
              <Settings2 size={18} />
              <span>快捷入口</span>
            </div>
            <Link className="quick-link-row" href="/agents/procure-flow">
              <strong>发起采购需求</strong>
              <span>用一句话生成可核对的采购草稿</span>
            </Link>
            <Link className="quick-link-row" href="/processes">
              <strong>查看我的流程</strong>
              <span>按状态、阶段或流程号查找</span>
            </Link>
            {!isAdmin ? <Link className="quick-link-row" href="/tasks">
              <strong>处理待确认事项</strong>
              <span>{pendingCount > 0 ? `当前有 ${pendingCount} 项需要确认` : "当前没有待确认事项"}</span>
            </Link> : null}
            {isAdmin ? (
              <>
                <Link className="quick-link-row" href="/admin">
                  <strong>系统配置</strong>
                  <span>维护业务系统与智能服务连接</span>
                </Link>
                <Link className="quick-link-row" href="/admin/platform-capabilities">
                  <strong>应用能力管理</strong>
                  <span>查看业务应用及其可用能力</span>
                </Link>
              </>
            ) : null}
          </div>
        </aside>
      </section>
    </main>
  );
}

function getAgentIcon(agentKey: string) {
  const icons = {
    "procure-flow": ShoppingCart,
    inventory: Boxes,
    "sales-order": PackageCheck,
    finance: BadgeDollarSign,
    "master-data": FileStack
  } as const;

  return icons[agentKey as keyof typeof icons] ?? Sparkles;
}
