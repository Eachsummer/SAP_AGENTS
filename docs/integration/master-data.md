# Master Data Dependencies

## Summary

ProcureFlow depends on SAP master data. Mock and DEV/Sandbox testing should use a controlled set of records so Agent behavior is repeatable.

## Required Master Data Categories

- company code
- purchasing organization
- purchasing group
- plant
- storage location when needed for GR
- material
- supplier
- unit of measure
- currency
- tax code
- payment terms
- account assignment category when needed

## Validation Expectations

The Agent may extract candidate fields, but master-data validity must be checked by code, mock data, or SAP-backed validation.

## Mock Dataset

The mock dataset should include:

- at least one valid material
- one missing or invalid material
- one valid supplier
- one blocked supplier
- one valid company code and purchasing organization pair
- one invalid organization pairing
- one invoice mismatch case

## DEV/Sandbox Dataset

DEV/Sandbox validation should use approved test records. Document numbers and master-data ids from DEV/Sandbox should not be presented as production evidence.

## Error Handling

Master-data errors should:

- enter `Error` or stay in `Checking`
- show the invalid field
- explain the next correction step
- avoid automatic SAP write retry

