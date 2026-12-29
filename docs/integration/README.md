# Integration for other projects

Other Sahil Lab divisions can write a verification record and validate it. ProofGravity never changes their repositories.

- Schema: `public/schema/verification-1.0.json`, also at https://sahiljangra12.github.io/proof-gravity/schema/verification-1.0.json
- Example: `public/examples/verification-record.json`
- Check: `node cli/proofgravity.mjs validate record.json`
- Workflow to copy: `github-action-template.yml`

A record says what was compared and by whom. It is not a certificate. The major version changes when a field is removed or changes meaning.
