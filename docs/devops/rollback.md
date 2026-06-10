# Rollback And Compensation

## Summary

Rollback for SAP Agent Platform must distinguish software rollback from SAP business compensation. SAP write actions can create durable business documents that are not undone by reverting code.

## Web Rollback

- Redeploy the previous Web artifact.
- Keep API contract compatibility for active processes.
- Do not delete process state during Web rollback.

## API Rollback

- Redeploy the previous API artifact.
- Verify process contract compatibility.
- Pause new high-risk executions if rollback affects Tool behavior.

## Database Rollback

- Prefer forward-compatible migrations.
- Do not run destructive migration rollback without process owner review.
- Keep audit events immutable.

## Agent Config Rollback

Agent prompt or policy changes should be versioned. Rollback should restore:

- prompt version
- confirmation policy
- Tool risk settings
- feature flags

## SAP Write Compensation

If SAP write output has already been created:

- identify process id and SAP document number
- capture SAP `RETURN` and audit events
- notify process owner
- use SAP-approved reversal or correction process
- record compensation action in audit events

Do not claim a code rollback has reversed SAP business state.

## Payment Boundary

Payment execution is outside MVP. If a future design adds it, rollback must include a finance-approved compensation process before implementation begins.

