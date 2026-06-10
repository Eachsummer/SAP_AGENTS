const agents = [
  {
    key: "procure-flow",
    icon: "PF",
    tone: "coral",
    name: "SAP ProcureFlow Agent",
    status: "可用",
    summary: "采购申请、采购订单、收货、发票校验、付款建议与状态跟踪。",
    route: "procure-flow"
  },
  {
    key: "inventory",
    icon: "IM",
    tone: "green",
    name: "Inventory Agent",
    status: "规划中",
    summary: "库存查询、批次检查、库存移动建议，后续接入平台运行时。",
    route: "agents"
  },
  {
    key: "finance",
    icon: "FI",
    tone: "amber",
    name: "Finance Agent",
    status: "规划中",
    summary: "AP 状态、清账建议、月结检查，不在本轮虚构自动化流程。",
    route: "agents"
  },
  {
    key: "master-data",
    icon: "MD",
    tone: "blue",
    name: "Master Data Agent",
    status: "规划中",
    summary: "供应商、物料和组织数据维护草稿，未来共用确认与审计能力。",
    route: "agents"
  },
  {
    key: "sales-order",
    icon: "SO",
    tone: "dark",
    name: "Sales Order Agent",
    status: "规划中",
    summary: "销售订单主题 Agent 入口预留，具体阶段和 Tool 后续调研。",
    route: "agents"
  }
];

const state = {
  activeView: "workbench",
  selectedAgentKey: "procure-flow",
  selectedProcessId: "PF-DEMO-0604",
  chatMessages: [
    {
      role: "ai",
      text:
        "我已经定位到采购订单 4500001234。当前建议进入 GR 人工确认，确认后我会通过 post_goods_receipt 调用 SAP Business Tool。"
    },
    {
      role: "user",
      text: "请帮我处理采购订单 4500001234 的收货，物料 HT-1000，数量 5 EA。"
    }
  ],
  procureFlowProcess: {
    id: "PF-DEMO-0604",
    agentKey: "procure-flow",
    requester: "林文武",
    stage: "GR",
    status: "WaitingUser",
    risk: "high",
    materialDoc: "",
    currentTool: "post_goods_receipt",
    documents: {
      pr: "1000000010",
      po: "4500001234",
      gr: "待过账",
      invoice: "待校验",
      payment: "建议未生成"
    },
    item: {
      material: "HT-1000",
      description: "笔记本电脑",
      plant: "1000",
      storageLocation: "0001",
      quantity: "5",
      unit: "EA",
      vendor: "100012",
      amount: "7,140.00 EUR"
    },
    returnMessages: [
      { type: "S", message: "PO 4500001234 已读取并通过基础检查", source: "SAP ProcureFlow Agent" },
      { type: "W", message: "GR 会影响库存数量，需要人工确认", source: "human-confirmation-policy" }
    ]
  },
  consoleLines: [
    { level: "info", text: "10:15:18 POST /agent-processes agentKey=procure-flow process=PF-DEMO-0604" },
    { level: "info", text: "10:15:20 GET /sap/bc/soap/rfc tool=query_purchase_order_summary" },
    { level: "warning", text: "10:15:22 post_goods_receipt paused: WaitingUser confirmation required" }
  ]
};

const processes = [
  {
    id: "PF-DEMO-0604",
    agentKey: "procure-flow",
    agentName: "SAP ProcureFlow Agent",
    stage: "GR",
    status: "WaitingUser",
    risk: "high",
    owner: "林文武",
    summary: "PO 4500001234 · HT-1000 · 5 EA"
  },
  {
    id: "PF-DEMO-IV-002",
    agentKey: "procure-flow",
    agentName: "SAP ProcureFlow Agent",
    stage: "IV",
    status: "WaitingUser",
    risk: "high",
    owner: "王敏",
    summary: "发票校验与三单匹配"
  },
  {
    id: "IM-DEV-0008",
    agentKey: "inventory",
    agentName: "Inventory Agent",
    stage: "STOCK_CHECK",
    status: "Done",
    risk: "low",
    owner: "赵晨",
    summary: "库存快照查询"
  },
  {
    id: "FI-DEV-0011",
    agentKey: "finance",
    agentName: "Finance Agent",
    stage: "AP_REVIEW",
    status: "Checking",
    risk: "medium",
    owner: "陈琳",
    summary: "AP 清账建议检查"
  }
];

const app = document.querySelector("#app");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function activeAgent() {
  return agents.find((agent) => agent.key === state.selectedAgentKey) || agents[0];
}

function updateNav() {
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === state.activeView);
  });
}

function badge(status) {
  const tone =
    status === "Done" ? "success" : status === "Running" || status === "Checking" ? "running" : status === "Error" ? "error" : "warning";
  return `<span class="badge ${tone}">${escapeHtml(status)}</span>`;
}

function agentRail() {
  return `
    <aside class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Agent Catalog</h2>
        <span class="badge running">${agents.length} 个入口</span>
      </div>
      <div class="agent-list">
        ${agents
          .map(
            (agent) => `
              <button class="agent-card ${agent.key === state.selectedAgentKey ? "active" : ""}" type="button" data-agent-key="${agent.key}">
                <span class="agent-icon ${agent.tone}">${agent.icon}</span>
                <span>
                  <h3>${escapeHtml(agent.name)}</h3>
                  <p>${escapeHtml(agent.summary)}</p>
                  <span class="tag-row">
                    <span class="tag">agentKey: ${escapeHtml(agent.key)}</span>
                    <span class="tag">${escapeHtml(agent.status)}</span>
                  </span>
                </span>
              </button>
            `
          )
          .join("")}
      </div>
    </aside>
  `;
}

function processTable(rows = processes) {
  const displayRows = rows.map((process) => {
    if (process.id !== state.procureFlowProcess.id) return process;
    return {
      ...process,
      stage: state.procureFlowProcess.stage,
      status: state.procureFlowProcess.status,
      summary:
        state.procureFlowProcess.status === "Done"
          ? `Material document ${state.procureFlowProcess.materialDoc}`
          : process.summary
    };
  });
  return `
    <div class="process-table-wrap">
      <table>
        <thead>
          <tr>
            <th>流程</th>
            <th>Agent</th>
            <th>阶段</th>
            <th>状态</th>
            <th>风险</th>
            <th>责任人</th>
            <th>摘要</th>
          </tr>
        </thead>
        <tbody>
          ${displayRows
            .map(
              (process) => `
                <tr class="clickable" data-process-id="${process.id}">
                  <td class="code">${escapeHtml(process.id)}</td>
                  <td>${escapeHtml(process.agentKey)}</td>
                  <td>${escapeHtml(process.stage)}</td>
                  <td>${badge(process.status)}</td>
                  <td>${escapeHtml(process.risk)}</td>
                  <td>${escapeHtml(process.owner)}</td>
                  <td>${escapeHtml(process.summary)}</td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function consolePanel() {
  return `
    <section class="console" aria-label="SAP execution console">
      <div class="console-header">
        <span>SAP Execution Console</span>
        <small>DEV · /sap/bc/soap/rfc</small>
      </div>
      <div class="console-lines" id="consoleLines">
        ${state.consoleLines
          .map((line) => `<code class="console-line ${line.level}">${escapeHtml(line.text)}</code>`)
          .join("")}
      </div>
      <div class="console-footer">
        <span>SAP: s4hana-dev-800</span>
        <span>不展示 raw XML</span>
      </div>
    </section>
  `;
}

function stageStrip() {
  const stages = ["PR", "PO", "GR", "IV", "PAYMENT"];
  const currentIndex = stages.indexOf(state.procureFlowProcess.stage);
  return `
    <div class="stage-strip" aria-label="ProcureFlow stage progress">
      ${stages
        .map((stage, index) => {
          const stageClass = index < currentIndex || (stage === "GR" && state.procureFlowProcess.status === "Done") ? "done" : index === currentIndex ? "active" : "";
          const label = stage === "PAYMENT" ? "Payment" : stage;
          return `<span class="stage-pill ${stageClass}">${label}</span>`;
        })
        .join("")}
    </div>
  `;
}

function renderWorkbench() {
  app.innerHTML = `
    <section class="layout-platform">
      ${agentRail()}
      <section class="panel raised">
        <div class="row-between">
          <div>
            <h1 class="display-title">统一 SAP 业务 Agent 工作台</h1>
            <p class="lead">平台层统一承载流程、确认、审计和 SAP Tool 调度；ProcureFlow 是第一个完整业务 Agent，其他 SAP 主题通过同一运行契约接入。</p>
          </div>
          <button class="primary-btn" type="button" data-view="agents">启动 Agent</button>
        </div>

        <div class="metric-grid">
          <div class="metric-card">
            <span>运行中流程</span>
            <strong>18</strong>
            <small>/agent-processes</small>
          </div>
          <div class="metric-card">
            <span>等待人工确认</span>
            <strong>5</strong>
            <small>GR / IV / Payment proposal</small>
          </div>
          <div class="metric-card">
            <span>SAP 连接</span>
            <strong>DEV OK</strong>
            <small>/sap/bc/soap/rfc</small>
          </div>
        </div>

        <section class="panel" style="margin-top: 16px;">
          <div class="table-toolbar">
            <div>
              <h2 class="panel-title">统一流程队列</h2>
              <p class="lead small">点击 PF-DEMO-0604 进入 ProcureFlow 流程详情。</p>
            </div>
            <div class="filter-row">
              <span class="tag">全部</span>
              <span class="tag">需确认</span>
              <span class="tag">高风险</span>
            </div>
          </div>
          ${processTable(processes.slice(0, 4))}
        </section>
      </section>

      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">平台级人工确认</h2>
          ${badge(state.procureFlowProcess.status)}
        </div>
        ${confirmationCard({ compact: true })}
        ${consolePanel()}
      </aside>
    </section>
  `;
}

function renderAgents() {
  const agent = activeAgent();
  const isProcureFlow = agent.key === "procure-flow";
  app.innerHTML = `
    <section class="layout-platform">
      ${agentRail()}
      <section class="panel raised">
        <div class="row-between">
          <div>
            <h1 class="display-title">Agent 应用</h1>
            <p class="lead">每个 SAP 业务 Agent 通过 AgentDefinition、Business Tools、状态机和人工确认策略接入平台。</p>
          </div>
          <button class="primary-btn" type="button" data-view="${isProcureFlow ? "procure-flow" : "processes"}">${isProcureFlow ? "进入 ProcureFlow" : "查看统一流程"}</button>
        </div>

        <section class="panel" style="margin-top: 16px;">
          <div class="panel-header">
            <h2 class="panel-title">${escapeHtml(agent.name)}</h2>
            <span class="tag">agentKey: ${escapeHtml(agent.key)}</span>
          </div>
          ${
            isProcureFlow
              ? procureFlowOverview()
              : `
                <div class="placeholder-grid">
                  <article class="placeholder-card">
                    <h3>接入状态</h3>
                    <p class="lead small">${escapeHtml(agent.summary)}</p>
                    <div class="tag-row" style="margin-top: 12px;">
                      <span class="tag">AgentDefinition 待定义</span>
                      <span class="tag">Tool Registry 待接入</span>
                      <span class="tag">Human Policy 待固化</span>
                    </div>
                  </article>
                  <article class="placeholder-card">
                    <h3>平台能力</h3>
                    <p class="lead small">未来 Agent 不新增独立主入口，统一使用 /agent-processes，通过 agentKey 区分业务主题。</p>
                  </article>
                </div>
              `
          }
        </section>
      </section>

      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">共享能力</h2>
          <span class="badge running">Platform</span>
        </div>
        <div class="tag-row">
          <span class="tag">Agent Runtime</span>
          <span class="tag">Tool Registry</span>
          <span class="tag">Human Checkpoints</span>
          <span class="tag">Audit Events</span>
          <span class="tag">SAP RFC Client</span>
        </div>
        ${consolePanel()}
      </aside>
    </section>
  `;
}

function procureFlowOverview() {
  return `
    <div class="row-between">
      <div>
        <p class="lead">采购到付款主流程保持单 Agent 体验：对话收集意图，结构化面板确认事实，高风险动作进入人工确认。</p>
        ${stageStrip()}
      </div>
      <button class="primary-btn" type="button" data-view="procure-flow">打开工作台</button>
    </div>
    <div class="document-grid">
      ${documentCard("PR", "采购申请", state.procureFlowProcess.documents.pr, "Done")}
      ${documentCard("PO", "采购订单", state.procureFlowProcess.documents.po, "Done")}
      ${documentCard("GR", "收货", state.procureFlowProcess.documents.gr, state.procureFlowProcess.status)}
      ${documentCard("IV", "发票校验", state.procureFlowProcess.documents.invoice, "WaitingUser")}
      ${documentCard("Payment", "付款建议/状态", state.procureFlowProcess.documents.payment, "WaitingUser")}
    </div>
  `;
}

function renderProcesses() {
  app.innerHTML = `
    <section class="layout-platform">
      ${agentRail()}
      <section class="panel raised">
        <div class="table-toolbar">
          <div>
            <h1 class="display-title">统一流程</h1>
            <p class="lead">平台 API 使用 /agent-processes 创建、查询和确认流程；ProcureFlow 兼容入口只是第一个应用的便利路径。</p>
          </div>
          <button class="primary-btn" type="button" data-view="procure-flow">打开 PF-DEMO-0604</button>
        </div>
        <div class="filter-row" style="margin: 16px 0;">
          <span class="tag">agentKey: all</span>
          <span class="tag">status: WaitingUser</span>
          <span class="tag">risk: high</span>
          <span class="tag">DEV/Sandbox</span>
        </div>
        ${processTable(processes)}
      </section>
      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">选中流程</h2>
          <span class="tag code">${escapeHtml(state.selectedProcessId)}</span>
        </div>
        <p class="lead small">点击表格中的 ProcureFlow 示例流程会进入单 Agent 工作台；其他 Agent 当前只显示平台占位详情。</p>
        ${consolePanel()}
      </aside>
    </section>
  `;
}

function renderProcureFlow() {
  app.innerHTML = `
    <section class="layout-procure">
      ${chatPanel()}
      <section class="panel raised">
        <div class="row-between">
          <div>
            <h1 class="display-title">SAP ProcureFlow Agent</h1>
            <p class="lead">采购到付款：PR → PO → GR → IV → Payment proposal/status。</p>
          </div>
          ${badge(state.procureFlowProcess.status)}
        </div>
        ${stageStrip()}
        <section class="panel" style="margin-top: 16px;">
          <div class="panel-header">
            <h2 class="panel-title">流程单据</h2>
            <span class="tag code">${escapeHtml(state.procureFlowProcess.id)}</span>
          </div>
          <div class="document-grid">
            ${documentCard("PR", "采购申请", state.procureFlowProcess.documents.pr, "Done")}
            ${documentCard("PO", "采购订单", state.procureFlowProcess.documents.po, "Done")}
            ${documentCard("GR", "收货", state.procureFlowProcess.documents.gr, state.procureFlowProcess.status)}
            ${documentCard("IV", "发票校验", state.procureFlowProcess.documents.invoice, "WaitingUser")}
            ${documentCard("Payment", "付款建议/状态", state.procureFlowProcess.documents.payment, "WaitingUser")}
          </div>
        </section>
        <section class="panel" style="margin-top: 16px;">
          <div class="panel-header">
            <h2 class="panel-title">结构化事实确认</h2>
            <span class="tag">表单确认事实</span>
          </div>
          ${itemSummary()}
        </section>
      </section>
      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">确认与执行</h2>
          <span class="tag">${escapeHtml(state.procureFlowProcess.currentTool)}</span>
        </div>
        ${confirmationCard({ compact: false })}
        ${consolePanel()}
      </aside>
    </section>
  `;
}

function chatPanel() {
  return `
    <aside class="panel chat-panel" aria-label="Agent conversation">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Agent 对话</h2>
          <p class="small muted">自然语言表达意图，结构化区域确认事实。</p>
        </div>
        <span class="badge running">AI</span>
      </div>
      <div class="chat-log" id="chatLog">
        ${state.chatMessages
          .map(
            (message) => `
              <div class="bubble ${message.role === "user" ? "user" : "ai"}">
                <span class="meta">${message.role === "user" ? "你" : "SAP ProcureFlow Agent"}</span>
                ${escapeHtml(message.text)}
              </div>
            `
          )
          .join("")}
      </div>
      <form class="chat-input" id="chatForm">
        <textarea id="chatInput" placeholder="例如：请帮我确认 PO 4500001234 的收货，数量 5 EA。"></textarea>
        <div class="button-row">
          <span class="hint-line">DEV/Sandbox 示例，不调用真实 API</span>
          <div class="button-row">
            <button class="ghost-btn" type="button" data-action="parse">解析并推进</button>
            <button class="primary-btn" type="submit">发送</button>
          </div>
        </div>
      </form>
    </aside>
  `;
}

function documentCard(code, title, number, status) {
  return `
    <article class="stage-card">
      <div class="row-between" style="display: flex;">
        <h3>${escapeHtml(code)} · ${escapeHtml(title)}</h3>
        ${badge(status)}
      </div>
      <dl>
        <div>
          <dt>单据/状态</dt>
          <dd class="code">${escapeHtml(number)}</dd>
        </div>
      </dl>
    </article>
  `;
}

function itemSummary() {
  const item = state.procureFlowProcess.item;
  return `
    <div class="process-card">
      <dl>
        <div><dt>供应商</dt><dd>${escapeHtml(item.vendor)}</dd></div>
        <div><dt>物料</dt><dd>${escapeHtml(item.material)} · ${escapeHtml(item.description)}</dd></div>
        <div><dt>数量</dt><dd>${escapeHtml(item.quantity)} ${escapeHtml(item.unit)}</dd></div>
        <div><dt>工厂/库存地点</dt><dd>${escapeHtml(item.plant)} / ${escapeHtml(item.storageLocation)}</dd></div>
        <div><dt>预计金额</dt><dd>${escapeHtml(item.amount)}</dd></div>
      </dl>
    </div>
  `;
}

function confirmationCard({ compact }) {
  const process = state.procureFlowProcess;
  const isDone = process.status === "Done";
  return `
    <article class="checkpoint-card">
      ${badge(isDone ? "Done" : "WaitingUser")}
      <h3>${isDone ? "收货已完成" : "收货过账需要确认"}</h3>
      <p>${isDone ? "SAP 已返回物料凭证号，流程可以进入发票校验准备。" : "GR 会影响库存数量和物料凭证。平台要求用户确认后才允许 SAP Business Tool 执行。"}</p>
      <dl class="checkpoint-dl">
        <div><dt>Agent</dt><dd>SAP ProcureFlow Agent</dd></div>
        <div><dt>Tool</dt><dd>${escapeHtml(process.currentTool)}</dd></div>
        <div><dt>Preview</dt><dd>PO ${escapeHtml(process.documents.po)} · ${escapeHtml(process.item.material)} · ${escapeHtml(process.item.quantity)} ${escapeHtml(process.item.unit)}</dd></div>
        <div><dt>付款边界</dt><dd>Payment 只展示付款建议和状态跟踪</dd></div>
      </dl>
      <div class="button-row" style="margin-top: 14px;">
        <button class="primary-btn" type="button" data-action="confirm" ${isDone ? "disabled" : ""}>确认执行</button>
        <button class="ghost-btn" type="button" data-view="confirm">查看确认</button>
        ${compact ? "" : '<button class="secondary-btn" type="button" data-view="sap-result">查看 SAP 结果</button>'}
      </div>
    </article>
  `;
}

function renderConfirm() {
  app.innerHTML = `
    <section class="layout-confirm">
      <section class="panel raised">
        <div class="result-hero">
          <div>
            <h1 class="display-title">人工确认</h1>
            <p class="lead">平台级确认页统一承接 GR、IV、Payment proposal 等高风险动作，保留责任人、预览、RETURN 消息和审计上下文。</p>
          </div>
          ${badge(state.procureFlowProcess.status)}
        </div>
        <div class="document-grid">
          ${itemSummary()}
          <article class="process-card">
            <h3>执行策略</h3>
            <dl>
              <div><dt>defaultExecution</dt><dd>simulate_then_confirm</dd></div>
              <div><dt>humanPolicy</dt><dd>GR / IV / Payment 默认确认</dd></div>
              <div><dt>API</dt><dd class="code">POST /agent-processes/${escapeHtml(state.procureFlowProcess.id)}/confirm</dd></div>
              <div><dt>SAP 通道</dt><dd class="code">/sap/bc/soap/rfc</dd></div>
            </dl>
          </article>
        </div>
      </section>
      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">确认动作</h2>
          <span class="tag">${escapeHtml(state.procureFlowProcess.requester)}</span>
        </div>
        ${confirmationCard({ compact: false })}
        ${consolePanel()}
      </aside>
    </section>
  `;
}

function renderSapResult() {
  const process = state.procureFlowProcess;
  app.innerHTML = `
    <section class="layout-result">
      <section class="panel raised">
        <div class="result-hero">
          <div>
            <h1 class="display-title">SAP 结果</h1>
            <p class="lead">展示业务单据号、标准化 RETURN 消息和下一步建议，不把 SOAP/XML 作为主界面。</p>
          </div>
          <span class="result-number">${escapeHtml(process.materialDoc || "待确认")}</span>
        </div>
        <div class="document-grid">
          ${documentCard("PR", "采购申请", process.documents.pr, "Done")}
          ${documentCard("PO", "采购订单", process.documents.po, "Done")}
          ${documentCard("GR", "物料凭证", process.documents.gr, process.status)}
          ${documentCard("IV", "发票校验", process.documents.invoice, "WaitingUser")}
          ${documentCard("Payment", "付款建议/状态", process.documents.payment, "WaitingUser")}
        </div>
        <section class="panel" style="margin-top: 16px;">
          <div class="panel-header">
            <h2 class="panel-title">RETURN 消息</h2>
            <span class="tag">标准化解析</span>
          </div>
          <div class="process-table-wrap">
            <table>
              <thead><tr><th>类型</th><th>消息</th><th>来源</th></tr></thead>
              <tbody>
                ${process.returnMessages
                  .map((msg) => `<tr><td>${escapeHtml(msg.type)}</td><td>${escapeHtml(msg.message)}</td><td>${escapeHtml(msg.source)}</td></tr>`)
                  .join("")}
              </tbody>
            </table>
          </div>
        </section>
      </section>
      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">下一步建议</h2>
          <span class="badge running">IV 准备</span>
        </div>
        <div class="tag-row">
          <span class="tag">准备三单匹配</span>
          <span class="tag">等待发票</span>
          <span class="tag">付款建议/状态跟踪</span>
        </div>
        <div class="button-row" style="margin-top: 14px;">
          <button class="primary-btn" type="button" data-view="procure-flow">返回 ProcureFlow</button>
          <button class="ghost-btn" type="button" data-view="workbench">返回工作台</button>
        </div>
        ${consolePanel()}
      </aside>
    </section>
  `;
}

function render() {
  updateNav();
  if (state.activeView === "agents") renderAgents();
  else if (state.activeView === "processes") renderProcesses();
  else if (state.activeView === "procure-flow") renderProcureFlow();
  else if (state.activeView === "confirm") renderConfirm();
  else if (state.activeView === "sap-result") renderSapResult();
  else renderWorkbench();
  scrollChatToBottom();
}

function scrollChatToBottom() {
  const chatLog = document.querySelector("#chatLog");
  if (chatLog) {
    chatLog.scrollTop = chatLog.scrollHeight;
  }
  const consoleLines = document.querySelector("#consoleLines");
  if (consoleLines) {
    consoleLines.scrollTop = consoleLines.scrollHeight;
  }
}

function sendChat(text) {
  const cleanText = text.trim();
  if (!cleanText) return;
  state.chatMessages.push({ role: "user", text: cleanText });
  state.chatMessages.push({
    role: "ai",
    text:
      "我会按 ProcureFlow 状态机处理：先校验 PO、物料和数量，再把高风险的 GR 停在 WaitingUser，等待你确认执行。"
  });
  state.consoleLines.push({
    level: "info",
    text: `10:16:02 POST /agent-processes/${state.procureFlowProcess.id}/messages message="${cleanText.slice(0, 42)}"`
  });
}

function parseAndAdvance() {
  state.procureFlowProcess.stage = "GR";
  state.procureFlowProcess.status = "WaitingUser";
  state.procureFlowProcess.documents.gr = "等待用户确认";
  state.chatMessages.push({
    role: "ai",
    text:
      "字段已抽取：PO 4500001234，物料 HT-1000，数量 5 EA。因为 GR 会影响库存，我已进入人工确认节点。"
  });
  state.consoleLines.push(
    { level: "info", text: "10:16:12 checkReadiness stage=GR status=Checking" },
    { level: "warning", text: "10:16:13 human checkpoint required for post_goods_receipt" }
  );
}

function confirmExecution() {
  if (state.procureFlowProcess.status === "Done") return;
  state.procureFlowProcess.status = "Done";
  state.procureFlowProcess.materialDoc = "5000012345";
  state.procureFlowProcess.documents.gr = "5000012345";
  state.procureFlowProcess.returnMessages = [
    { type: "S", message: "BAPI_GOODSMVT_CREATE 执行成功，物料凭证已生成 5000012345", source: "SAP" },
    { type: "S", message: "BAPI_TRANSACTION_COMMIT 已提交", source: "SAP RFC Client" },
    { type: "I", message: "下一步建议进入发票校验准备", source: "SAP ProcureFlow Agent" }
  ];
  state.chatMessages.push({
    role: "ai",
    text:
      "收货已完成，SAP 返回物料凭证 5000012345。下一步建议准备发票校验与三单匹配。"
  });
  state.consoleLines.push(
    { level: "info", text: "10:16:20 POST /agent-processes/PF-DEMO-0604/confirm confirmedBy=林文武" },
    { level: "info", text: "10:16:21 /sap/bc/soap/rfc BAPI_GOODSMVT_CREATE start" },
    { level: "success", text: "10:16:22 BAPI_GOODSMVT_CREATE success MaterialDocument=5000012345" },
    { level: "info", text: "10:16:23 /sap/bc/soap/rfc BAPI_TRANSACTION_COMMIT start" },
    { level: "success", text: "10:16:23 BAPI_TRANSACTION_COMMIT success" }
  );
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    state.activeView = viewButton.dataset.view;
    render();
    return;
  }

  const agentButton = event.target.closest("[data-agent-key]");
  if (agentButton) {
    state.selectedAgentKey = agentButton.dataset.agentKey;
    state.activeView = state.selectedAgentKey === "procure-flow" ? "procure-flow" : "agents";
    render();
    return;
  }

  const processRow = event.target.closest("[data-process-id]");
  if (processRow) {
    state.selectedProcessId = processRow.dataset.processId;
    const selected = processes.find((process) => process.id === state.selectedProcessId);
    state.selectedAgentKey = selected ? selected.agentKey : state.selectedAgentKey;
    state.activeView = selected && selected.agentKey === "procure-flow" ? "procure-flow" : "agents";
    render();
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    if (actionButton.dataset.action === "parse") {
      parseAndAdvance();
      state.activeView = "procure-flow";
    }
    if (actionButton.dataset.action === "confirm") {
      confirmExecution();
      state.activeView = "sap-result";
    }
    render();
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.id !== "chatForm") return;
  event.preventDefault();
  const input = document.querySelector("#chatInput");
  sendChat(input.value);
  input.value = "";
  state.activeView = "procure-flow";
  render();
});

render();
