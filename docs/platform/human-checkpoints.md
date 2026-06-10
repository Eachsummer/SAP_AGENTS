# Human Checkpoints

## Summary

Human checkpoints are a platform-level safety mechanism. Each Agent can define its own high-risk stages, but the platform owns the confirmation record shape and audit expectations.

## Shared Confirmation Model

Each confirmation should capture:

- process id
- agent key
- stage
- selected Tool
- action preview
- risk reason
- confirming domain account
- confirmation timestamp
- optional user comment

## Default Policy

- Low-risk query actions can run automatically.
- Medium-risk create actions can run automatically in DEV/Sandbox when fields are complete and permissions are clear.
- High-risk write actions require confirmation.
- Direct real payment execution is out of scope for v1.

## ProcureFlow Defaults

| Stage | Default |
| --- | --- |
| `PR` | auto when ready |
| `PO` | auto when ready |
| `GR` | confirm |
| `IV` | confirm |
| `PAYMENT` | confirm for proposal/status flow only |
