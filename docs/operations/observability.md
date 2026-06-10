# Observability

## Summary

Observability should make Agent runs, SAP calls, human confirmations, and platform health visible. Operators should be able to answer what happened, who confirmed it, and what SAP returned.

## Logs

Log events for:

- process creation
- state transitions
- Agent extraction result category
- Tool check
- Tool execution
- SAP call summary
- SAP `RETURN`
- confirmation decision
- retry or error

Do not log secrets or raw authorization headers.

## Metrics

Recommended metrics:

- API latency
- Agent run duration
- Tool execution duration
- SAP call duration
- SAP error rate
- process error rate
- pending confirmation count
- queue backlog when BullMQ is introduced
- retry count

## Tracing

Trace should connect:

```text
Web request -> API process -> Agent run -> Tool check/execute -> SAP client -> audit event
```

## Dashboards

Initial dashboards should show:

- active processes by Agent
- stuck processes by status
- pending confirmations
- SAP success/error ratio
- recent high-risk actions

## Alerts

Alert candidates:

- SAP endpoint unreachable
- error rate spike
- queue backlog growth
- confirmation backlog growth
- repeated duplicate submission attempts
- unexpected payment execution flag enabled

