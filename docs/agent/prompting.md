# Agent Prompting Policy

## Summary

Prompts help the Agent understand users and communicate clearly. Prompts do not own permissions, SAP commits, high-risk execution policy, or payment execution.

## Allowed Prompt Responsibilities

Prompts may:

- classify user intent
- extract candidate business fields
- ask follow-up questions
- summarize draft data
- explain normalized SAP `RETURN` messages
- suggest next steps based on deterministic process state

## Forbidden Prompt Responsibilities

Prompts must not:

- decide SAP authorization
- decide whether a write action needs commit
- bypass `WaitingUser`
- invent SAP document numbers
- execute or imply real payment execution
- expose raw SOAP/XML to users
- select arbitrary BAPI/RFC functions

## Field Extraction Rules

Field extraction should output structured data that is validated by schema or code. Low confidence, missing required fields, or conflicting fields must keep the process in `Collecting` or `Checking`.

## Follow-Up Rules

Follow-up questions should:

- ask for the smallest missing set of information
- use business language
- avoid asking for internal BAPI names
- preserve already confirmed fields
- mention risk only when it changes user action

## Explanation Rules

SAP errors should be explained using normalized `RETURN` data. The Agent may translate technical messages into business guidance, but it must keep the original message type, code, and source available for audit and technical review.

## Prompt Versioning

Future prompt templates should be versioned. Process records should capture the prompt version used for field extraction or explanation when that output affects process state.

