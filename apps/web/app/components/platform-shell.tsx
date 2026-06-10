import Image from "next/image";
import Link from "next/link";
import { Bell, CircleHelp, Globe2 } from "lucide-react";

export function PlatformTopbar({ section = "工作台" }: { section?: string }) {
  return (
    <header className="topbar">
      <Link className="brand-lockup" href="/" aria-label="SAP Agent Platform 首页">
        <Image src="/sap-logo.svg" alt="SAP" width={62} height={30} priority />
        <div>
          <strong>SAP Agent Platform</strong>
          <span>{section}</span>
        </div>
      </Link>
      <nav aria-label="主导航">
        <Link href="/">工作台</Link>
        <Link href="/agents/procure-flow">Agent 应用</Link>
        <Link href="/processes">统一流程</Link>
        <Link href="/admin">系统配置</Link>
      </nav>
      <div className="top-actions" aria-label="用户工具">
        <button aria-label="通知">
          <Bell size={17} />
          <span className="notification-dot">6</span>
        </button>
        <button aria-label="帮助">
          <CircleHelp size={17} />
        </button>
        <button aria-label="语言">
          <Globe2 size={17} />
        </button>
        <div className="user-chip" title="林文武">
          <span>LW</span>
          <strong>林文武</strong>
        </div>
      </div>
    </header>
  );
}
