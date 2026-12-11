# Vendored: fips205-move

Pure-Move FIPS 205 (SLH-DSA) signature verification, gas-optimized for IOTA.

| | |
|---|---|
| Upstream | https://github.com/alexsporn/fips205-move |
| Commit | `29cd5036130b8b3eda3bcd80f16653ab3679d57d` (2026-12-07) |
| Author | Alexander Sporn |
| License | Apache-2.0 — see [LICENSE](./LICENSE) |
| Modifications | **None.** All `.move` files are byte-identical to the upstream commit. |
| Audit status | Not audited (upstream states it is experimental). |

The files are compiled into the `iota_pq_vault` package under the named address
`fips205` (set to `0x0` in `Move.toml`), so publishing needs no separate package.

`iota_pq_vault::pq_vault` uses `fips205::slh_dsa_sha2_128s::verify(msg, sig, pk)`
(FIPS 205 "pure" mode with empty context: `M' = 0x00 || 0x00 || M`), which matches the
`@noble/post-quantum` signer used by the CLI.

## Updating

```bash
git clone https://github.com/alexsporn/fips205-move /tmp/fips205-move
git -C /tmp/fips205-move checkout <commit>
cp /tmp/fips205-move/sources/*.move iota-pq-vault/move/sources/fips205/
# update the commit above, then: cd iota-pq-vault/cli && npm run move:test
```

Verify the vendored copy against upstream:

```bash
diff -r <(cd /tmp/fips205-move/sources && sha256sum *.move) \
        <(cd iota-pq-vault/move/sources/fips205 && sha256sum *.move)
```
