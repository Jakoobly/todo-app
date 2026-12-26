# Security review brought forward

- **What:** `src/server/rights.test.ts` checks every endpoint with five roles: owner, edit, view, outsider, administrator. If an endpoint is missing from the table, the test fails.
- **What:** Password attempts count before the result is known. All places that ask a signed-in person for the password share one limit. Sign-in only accepts JSON.
- **What:** A series now only has an effect within one list. Dates end with the year 9998.
- **Why:** Through the test address, the app is already publicly reachable before Sprint 3.
- **Note:** New features from Sprint 3, the target device and the load test will be checked with S3-11.
