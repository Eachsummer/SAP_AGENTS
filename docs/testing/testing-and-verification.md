# Testing And Verification

## Summary

Testing must prove the Agent architecture remains controlled:

- shared schemas accept only supported ProcureFlow stages and states
- the state machine routes correctly
- high-risk stages enter human confirmation
- SAP RFC/SOAP client parses `RETURN`
- build/typecheck still pass
- frontend pages render and support the expected workflow

## Standard Commands

Run before claiming completion:

```bash
npm test
npm run typecheck
npm run build
```

Expected coverage today:

- shared schema tests
- ProcureFlow state machine tests
- SAP RFC client tests
- Next.js production build
- NestJS TypeScript build

## API Smoke Test

With API running:

```bash
npm run dev:api
```

Create a PR process:

```bash
curl -s -X POST http://localhost:4000/procure-flow-processes \
  -H 'Content-Type: application/json' \
  -d '{"message":"为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15","domainAccount":"corp\\demo.user"}'
```

Expected result in the current scaffold:

- `currentStage` is `PR`
- `currentStatus` becomes `Done`
- mock PR document number is present

## Frontend Smoke Test

With Web and API running:

```bash
npm run dev:api
npm run dev
```

Check these URLs:

```text
http://localhost:3000
http://localhost:3000/processes
http://localhost:3000/processes/PF-DEMO-20260604
http://localhost:3000/processes/PF-DEMO-20260604/confirm
http://localhost:3000/sap-results/5000012345
```

Verify:

- workbench loads
- process stages are visible
- GR shows `WaitingUser`
- confirmation page explains the risk
- SAP result page shows document number and RETURN summary
- mobile layout stacks without horizontal overflow

## SAP RFC/SOAP Tests

The RFC client must be tested without a live SAP system for:

- SOAP envelope creation
- `SOAPAction` function naming
- SAP `RETURN` normalization
- success/error detection from `TYPE`
- document number and year extraction
- commit call behavior for successful write actions

Live SAP tests belong in DEV/Sandbox only until security and permission policy is complete.

## Regression Scenarios

Keep or add tests for:

- missing PR required fields stays in `Collecting`
- ready PR can run automatically
- GR routes to `WaitingUser`
- user confirmation routes to `Running`
- SAP success routes to `Done`
- SAP business error routes to `Error`
- raw XML does not leak to frontend-facing result shapes

## Completion Rule

Do not claim documentation, code, or UI changes are complete without fresh verification evidence from the relevant commands.
