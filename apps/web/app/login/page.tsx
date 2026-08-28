"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { mockPlatformUsers, type PlatformUser } from "@sap-agents/shared";
import { loginPlatformUser, listPlatformUsers } from "../lib/platform-api";
import { storeSession } from "../lib/auth-client";
import "../portal.css";

export default function LoginPage() {
  const router = useRouter();
  const [users, setUsers] = useState<readonly PlatformUser[]>(mockPlatformUsers);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState("请选择你的账号进入系统。");

  const nextPath = useMemo(() => {
    if (typeof window === "undefined") return "/";
    return new URLSearchParams(window.location.search).get("next") || "/";
  }, []);

  useEffect(() => {
    listPlatformUsers()
      .then(setUsers)
      .catch(() => setNotice("暂时无法读取账号，请稍后重试。"));
  }, []);

  async function login(user: PlatformUser) {
    setBusyUserId(user.id);
    try {
      const session = await loginPlatformUser(user.id);
      storeSession(session);
      router.replace(nextPath);
    } catch {
      setNotice("登录未完成，请检查服务连接后重试。");
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <main className="login-shell">
      <section className="login-hero">
        <div className="login-brand">
          <Image src="/sap-logo.svg" alt="SAP" width={72} height={36} priority />
          <div>
            <strong>SAP 智能业务平台</strong>
            <span>企业业务协同入口</span>
          </div>
        </div>
        <h1>登录智能业务平台</h1>
        <p>
          在一个工作台进入不同业务应用、跟踪处理进度并完成重要事项确认。采购到付款是本次试点开放的第一个应用。
        </p>
        <div className="login-policy">
          <ShieldCheck size={18} />
          <span>账号权限按角色区分，关键业务操作会保留确认记录。</span>
        </div>
      </section>

      <section className="login-card">
        <span className="small-label">账号登录</span>
        <h2>选择账号</h2>
        <p>{notice}</p>
        <div className="login-user-list">
          {users.map((user) => (
            <button className={`login-user-card ${user.role}`} key={user.id} onClick={() => login(user)} disabled={busyUserId === user.id}>
              <span className="login-avatar">{user.initials}</span>
              <div>
                <strong>{user.displayName}</strong>
                <small>{user.domainAccount}</small>
                <em>{user.roleLabel}</em>
              </div>
              {user.role === "admin" ? <LockKeyhole size={18} /> : <UserRound size={18} />}
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
