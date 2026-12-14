# docs/g4c -- the final files of the four G4c proposals

V = 20 BNB, band ±35%, computed with `script/g4c/G4C_draft.mjs` at block 139350639
(2026-12-14 19:05:10 UTC). These are the bytes sent to the Governor. See
`docs/G4C_PROPOSAL.md`.

| File | Content |
|---|---|
| `G4C_params.json` | V, the band, D, Emin, the deadline |
| `G4C_draft_record.json` | the block, its hash and time, the reserves read, the price band |
| `G4C_proposal_N_calldata.hex` | the `propose()` calldata of proposal N: the data field of the transaction to the Governor |
| `G4C_proposal_N_description.txt` | its description (the bytes sent have no trailing newline) |
| `G4C_manifest.json` | decoded fields, sizes and hashes |
| `.gitattributes` | no line-ending conversion in this folder: the files are compared byte for byte |

Check them with `node script/g4c/G4C_verify.mjs --dir docs/g4c`.

The earlier draft of these files (block 139329508, band ±25%, rehearsal run 4) is in the
history of this folder.

The rehearsal harness, the run-4 report, the owner runbook, G4C_draft.mjs and the rehearsal commits named here (04fb632, ee23909) are kept in the project's private records and are not published in this repository. The four calldata can be rebuilt and checked with script/g4c/G4C_verify.mjs alone.
