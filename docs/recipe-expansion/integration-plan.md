# Reviewed catalog integration

Integrate the 96 currently usable content-reviewed candidates; hold OpenCola because its review explicitly leaves concentrated ingredients and dosing unresolved. Preserve the existing 29 recipes.

1. Build a reproducible release from the readiness manifest. Preserve original ingredient lines, reviewed rating scope, time ranges, waiting stages, source links and attribution. Do not reuse provisional parsed amounts.
2. Test the release, unknown-allergen exclusion and rendering of estimated/unknown times. Keep the existing RPC signature and use a separate metadata lookup for returned IDs.
3. Import atomically with deterministic IDs, reject collisions and allow identical reruns. Every imported recipe and ingredient occurrence remains allergen-unknown.
4. Verify live counts, unchanged original rows and readable metadata. Run the App checks and record exactly what was deployed.
