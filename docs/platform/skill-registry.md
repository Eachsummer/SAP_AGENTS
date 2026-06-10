# Agent Skill Registry

## Summary

The Skill Registry organizes reusable Agent capabilities. A Skill helps an Agent understand, explain, validate, and guide a workflow. It is not the same as a Business Tool.

Business Tools execute business actions. Skills shape the Agent's reasoning and user experience.

## Skill Versus Business Tool

| Area | Skill | Business Tool |
| --- | --- | --- |
| Main role | Organize Agent capability | Execute business action |
| Contains | prompts, schemas, examples, eval cases, allowed tool list | `check` and `execute` implementation |
| SAP write access | No | Yes, through SAP client boundary |
| Naming | capability-oriented | business-action-oriented |
| Example | `procure-flow.field-extraction` | `create_purchase_requisition` |

A Skill must not call SAP directly, build SOAP/XML, or decide commit behavior.

## Skill Contents

A platform Skill may contain:

- prompt template references
- field schema references
- extraction and explanation examples
- validation rules or deterministic rule references
- eval case references
- allowed Business Tool names
- data policy notes
- human checkpoint guidance

Skill metadata should be versioned so changes to prompt behavior can be evaluated and rolled back.

## ProcureFlow Initial Skills

The first registered ProcureFlow skills are:

- `procure-flow.field-extraction`: convert natural-language procurement intent into structured PR/PO/GR/IV/Payment proposal fields.
- `procure-flow.sap-return-explanation`: explain SAP RETURN messages in business language.
- `procure-flow.human-checkpoint-guidance`: prepare confirmation text, editable fields, and risk explanations for high-impact stages.

These skills reference allowed Business Tools by business action name only. They must not list raw BAPI/RFC names.

## Registry Flow

```mermaid
flowchart LR
  Agent[Business Agent] --> Skill[Skill Registry]
  Skill --> Prompt[Prompt refs]
  Skill --> Schema[Schema refs]
  Skill --> Eval[Eval refs]
  Skill --> Allowed[Allowed Business Tools]
  Allowed --> Tools[Business Tool Registry]
```

## Development Rules

- Add a Skill when a capability is reusable across stages or future Agents.
- Keep deterministic rules in code or policy documents, not only prompt text.
- Keep eval cases next to every non-trivial Skill.
- Skills may restrict the allowed Tool set; they must not expand beyond platform policy.
- Skills must not contain real SAP credentials, raw passwords, LLM API keys, or bearer tokens.
- Skills must not expose arbitrary BAPI/RFC selectors.

## Code Skeleton

The current lightweight skeleton lives in:

```text
apps/api/src/platform/skills/
```

It supports skill registration, lookup by `agentKey + skillKey`, and safe allowed-tool listing.
