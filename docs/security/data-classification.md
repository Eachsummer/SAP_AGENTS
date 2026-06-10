# Data Classification

## Summary

SAP Agent Platform handles business data, SAP technical data, and AI conversation data. Each category needs explicit handling rules.

## Data Classes

### Public Design Data

Examples:

- prototype screenshots
- marketing video
- general architecture diagrams

Handling: may be shared internally for design review.

### Internal Business Data

Examples:

- purchase descriptions
- company code
- purchasing organization
- process status
- user display name

Handling: store in platform records and audit logs with normal internal access controls.

### Sensitive Business Data

Examples:

- supplier details
- prices
- invoice data
- payment proposal data
- tax and bank-related fields if introduced

Handling: restrict access, avoid unnecessary LLM exposure, and mask in broad logs.

### Technical Sensitive Data

Examples:

- raw SAP XML
- SAP endpoint
- authentication traces
- error payloads containing system details

Handling: store only when needed for diagnostics and protect more strongly than business summaries.

### AI Interaction Data

Examples:

- user prompts
- extracted fields
- model explanations
- prompt versions

Handling: retain only according to approved policy and avoid sending fields that are not needed for the task.

## Display Rules

Business UI should show:

- summaries
- document numbers
- normalized `RETURN`
- next-step guidance

Business UI should not show raw SOAP/XML by default.

