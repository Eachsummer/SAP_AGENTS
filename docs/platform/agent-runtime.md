# Agent Runtime

## Summary

The SAP Agent Platform hosts multiple SAP business agents. ProcureFlow is the first application on the platform, not the platform itself.

Each business agent is registered through an `AgentDefinition`:

```ts
type AgentDefinition = {
  agentKey: string;
  displayName: string;
  stages: readonly string[];
  defaultStage: string;
  statusModel: readonly AgentStatus[];
  createInitialProcess(input): AgentProcess;
  advanceProcess(process, event): AgentProcess;
};
```

## Runtime Boundary

```text
Web Portal
-> Backend API
-> Agent Processes API
-> Agent Registry
-> selected AgentDefinition
-> Agent state machine
-> Business Tool Registry
-> SAP RFC/SOAP Client
```

## Rules

- New SAP agents must be added as an `AgentDefinition`.
- Agents own their business stages and state machine behavior.
- Platform code owns process routing, shared tool lookup, confirmation records, and audit structure.
- Agent prompts cannot decide permissions, commit behavior, or high-risk execution policy.

## First Registered Agent

```text
agentKey: procure-flow
displayName: SAP ProcureFlow Agent
stages: PR, PO, GR, IV, PAYMENT
```
