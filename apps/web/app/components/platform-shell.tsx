"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import type { PlatformSession } from "@sap-agents/shared";
import { clearStoredSession, getStoredSession, isAdminSession } from "../lib/auth-client";
import { listPendingTasks } from "../lib/platform-api";

export function PlatformTopbar({
  section = "我的工作台",
  onNavigate
}: {
  section?: string;
  onNavigate?: (href: string) => boolean;
}) {
  const router = useRouter();
  const [session, setSession] = useState<PlatformSession | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const refresh = () => setSession(getStoredSession());
    refresh();
    window.addEventListener("sap-agent-session-change", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("sap-agent-session-change", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setPendingCount(0);
      return;
    }
    listPendingTasks(session.user.domainAccount)
      .then((tasks) => setPendingCount(tasks.length))
      .catch(() => setPendingCount(0));
  }, [session]);

  function logout() {
    clearStoredSession();
    router.replace("/login");
  }

  const admin = isAdminSession(session);

  function guardNavigation(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (onNavigate?.(href) === false) event.preventDefault();
  }

  return (
    <header className="topbar">
      <Link className="brand-lockup" href="/" aria-label="SAP 智能业务平台首页" onClick={(event) => guardNavigation(event, "/")}>
        <Image src="/sap-logo.svg" alt="SAP" width={62} height={30} priority />
        <div>
          <strong>SAP 智能业务平台</strong>
          <span>{section}</span>
        </div>
      </Link>
      <nav aria-label="主导航">
        <Link href="/" onClick={(event) => guardNavigation(event, "/")}>我的工作台</Link>
        <Link href="/agents/procure-flow" onClick={(event) => guardNavigation(event, "/agents/procure-flow")}>采购助手</Link>
        <Link href="/processes" onClick={(event) => guardNavigation(event, "/processes")}>我的流程</Link>
        <Link href="/tasks" onClick={(event) => guardNavigation(event, "/tasks")}>待我确认</Link>
        {admin ? <Link href="/admin" onClick={(event) => guardNavigation(event, "/admin")}>管理中心</Link> : null}
      </nav>
      <div className="top-actions" aria-label="用户工具">
        <Link className="top-icon-link" href="/tasks" aria-label={`待我确认${pendingCount ? `，${pendingCount} 项` : ""}`} onClick={(event) => guardNavigation(event, "/tasks")}>
          <Bell size={17} />
          {pendingCount > 0 ? <span className="notification-dot">{pendingCount}</span> : null}
        </Link>
        {session ? (
          <>
            <div className="user-chip" title={session.user.domainAccount}>
              <span>{session.user.initials}</span>
              <strong>{session.user.displayName}</strong>
              <small>{session.user.roleLabel}</small>
            </div>
            <button aria-label="退出登录" title="退出登录" onClick={logout}>
              <LogOut size={17} />
            </button>
          </>
        ) : (
          <Link className="login-link" href="/login">
            登录
          </Link>
        )}
      </div>
    </header>
  );
}
