export type Locale = 'en' | 'de' | 'es';

const STORAGE_KEY = 'pq_vault_ui_locale';

type Dict = Record<string, string>;

const en: Dict = {
  'errors.keysMismatch': "This profile does not belong to this vault: the vault key on chain is a different one. Open the .pqvault the vault was created with (not a profile generated later).",
  'errors.abort4': "Amount must not be 0.",
  'errors.abort5': "The vault does not hold enough balance for this amount.",
  'errors.abort8': "Ed25519 signature rejected: the profile does not match the vault, or the nonce changed meanwhile. Refresh the vault and check the profile.",
  'errors.abort9': "Post-quantum signature (SLH-DSA) rejected: the profile does not match the vault.",
  'errors.abort10': "This stake position does not belong to the vault.",
  'wiz.progress': "Step {{n}} of {{total}}",
  'wiz.next': "Next",
  'wiz.back': "Back",
  'wiz.start': "Let's start",
  'wiz.log': "Log",
  'wiz.close': "Close",
  'wiz.welcome.title': "Welcome",
  'wiz.welcome.desc': "Your vault for IOTA: Ed25519 plus post-quantum signature, all local on this phone. Testnet only.",
  'wiz.welcome.p1': "Set everything up in 6 short steps. You need:",
  'wiz.welcome.b1': "a profile file (.pqvault) holding your keys",
  'wiz.welcome.b2': "a gas wallet to pay network fees",
  'wiz.welcome.b3': "a vault that holds your funds",
  'wiz.access.title': "Access",
  'wiz.access.desc': "Your profile holds the keys. Create a new one or open an existing one.",
  'wiz.tab.new': "Create new",
  'wiz.tab.open': "Open",
  'wiz.gate.keys': "Create or open your profile first.",
  'wiz.gas.title': "Gas wallet",
  'wiz.gas.desc': "Gas pays network fees. Send testnet IOTA to this address (faucet).",
  'wiz.gas.empty': "No gas wallet yet. Open your profile in the previous step first.",
  'wiz.gas.own': "Use my own gas key (optional)",
  'wiz.network.title': "Network",
  'wiz.network.desc': "The defaults fit the IOTA testnet. You usually change nothing here.",
  'wiz.vault.title': "Vault",
  'wiz.vault.desc': "Create a new vault or enter the ID of an existing one.",
  'wiz.vault.era': "Advanced: vault version",
  'wiz.gate.vault': "Create a vault or enter a vault ID.",
  'wiz.actions.title': "Actions",
  'wiz.actions.desc': "Deposit, withdraw, stake. Every action needs both signatures (10–30 s).",
  'wiz.act.deposit': "Deposit",
  'wiz.act.withdraw': "Withdraw",
  'wiz.act.stake': "Stake",
  'wiz.act.unstake': "Unstake",
  'gas.addHint': "No gas wallet in this profile yet. Add one (re-exports the profile) so you never have to type a gas key.",
  'gas.addPass': "Profile passphrase",
  'btn.addGas': "Create gas wallet in profile",
  'log.gasFromProfile': "Gas wallet loaded from the profile — no key entry needed.",
  'log.gasAdded': "Gas wallet added. Replace your old .pqvault backup with the newly exported file.",
  'doc.title': 'Sav(e)IOTA (local)',
  'doc.description':
    'Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.',
  'banner.badge': 'Testnet PoC',
  'banner.html':
    '<strong>Not audited</strong> — research only. No mainnet. Runs only on <strong>127.0.0.1</strong>; keys never sent to third parties.',
  'hero.title': 'Sav(e)IOTA',
  'hero.tagline':
    'Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.',
  'chip.hybrid': 'Ed25519 + SLH-DSA',
  'chip.local': 'Your PC only',
  'chip.profile': '.pqvault profile',
  'lang.en': 'English',
  'lang.de': 'Deutsch',
  'lang.es': 'Español',
  'lang.label': 'Language',
  'steps.aria': 'Progress',
  'twoKeys.title': 'Two keys — who opens the vault?',
  'twoKeys.intro':
    'The PQ vault separates <strong>vault rights</strong> (withdraw, stake) and <strong>network fees</strong>. You need both to work — only one protects the contents.',
  'twoKeys.th.key': 'Key',
  'twoKeys.th.use': 'Purpose',
  'twoKeys.th.loss': 'If lost?',
  'twoKeys.vault.key': 'Vault (step 1)',
  'twoKeys.vault.use':
    '<code>.pqvault</code> / mnemonic — <strong>only</strong> for withdraw &amp; stake (hybrid signature)',
  'twoKeys.vault.loss': 'Vault <strong>unusable on-chain</strong> — backup required',
  'twoKeys.gas.key': 'Gas (step 2)',
  'twoKeys.gas.use': 'CLI address — fees, faucet, <strong>deposits</strong> from this wallet',
  'twoKeys.gas.loss': 'New CLI wallet OK — <strong>vault still works</strong> if vault backup exists',
  'twoKeys.footer':
    '<strong>Gas address alone</strong> cannot access vault IOTA. Without the vault key you can only deposit or pay fees.',
  'warn.local.html':
    '<strong>Local browser</strong> Unlocked profile = keys in tab memory. Gas via <strong>CLI bridge</strong>. <strong>Done?</strong> Step 4 → <strong>Clear session</strong> → close tab.',
  'keymode.legend': 'Access method',
  'keymode.profile.title': 'Profile file',
  'keymode.profile.desc': '<code>.pqvault</code> + passphrase',
  'keymode.profile.badge': 'Recommended',
  'keymode.cli.title': 'CLI only',
  'keymode.cli.desc': 'Sign in terminal',
  'keymode.cli.badge': 'Advanced',
  'keymode.expert.title': '24 words',
  'keymode.expert.desc': 'Classic mnemonic',
  'keymode.expert.badge': 'Expert',
  'warn.backup.html':
    '<strong>Do not forget backup</strong> Without <code>.pqvault</code> and passphrase you cannot withdraw. Never store passphrase in the cloud.',
  'profile.new': 'Create new',
  'profile.pass2': 'Repeat',
  'profile.open': 'Open existing',
  'profile.file': 'Choose <code>.pqvault</code>',
  'profile.unlock': 'Unlock profile',
  'profile.passOnly': 'Passphrase',
  'warn.gasCli.html':
    '<strong>Gas ≠ vault</strong> Stolen gas cannot withdraw; keep the vault key separate.',
  'keyCli.title': 'Terminal commands',
  'keyCli.hint1':
    '<code>npm run keygen -- --generate</code> · <code>cli/.vault-mnemonic.local</code> · <code>npm run withdraw</code> / <code>npm run stake</code>',
  'keyCli.hint2': 'Here: deposit &amp; balance with <strong>CLI bridge</strong> (step 2).',
  'warn.expert.html':
    '<strong>Full control if leaked</strong> Anyone with the 24 words controls the vault. No photos, no chat paste.',
  'expert.title': 'Mnemonic',
  'expert.words': 'English word list',
  'expert.gen': 'Generate new',
  'expert.placeholder': 'word1 word2 … word24',
  'remember.label': 'Remember for this browser session (disable on shared PCs)',
  'warn.remember.html':
    '<strong>Stored in this browser</strong> Others on the PC may read <code>sessionStorage</code>. Then: step 4 → clear session.',
  'roadmap.summary': 'Roadmap: more encryption options',
  'roadmap.1': 'Vault bridge — sign without tab memory',
  'roadmap.2': 'Passkey to unlock',
  'roadmap.3': 'On-chain delay before withdraw',
  'p2.title': 'Network & gas',
  'p2.hint': 'Testnet RPC and how transaction fees are paid.',
  'warn.rpc.html':
    '<strong>Check RPC & package</strong> Allowlisted RPCs only. Use only this repo’s UI on localhost or the app built from its GitHub releases.',
  'field.rpc': 'RPC (testnet)',
  'field.package': 'Package ID',
  'field.vaultEra': 'Vault created around (publish era)',
  'vaultEra.auto': 'Auto (from on-chain object)',
  'vaultEra.autoHint':
    'Auto uses the vault object’s package after refresh. Pick a publish era if you know when the vault was created (helps legacy drains years later).',
  'vaultEra.drainHint':
    'This era is for emptying old vaults only — the on-chain package must still exist on the network.',
  'vaultEra.createHint': 'Current era — use for new vaults after this publish date.',
  'vaultEra.applied': 'Package ID set for publish era {{when}}.',
  'vaultEra.noCreateDrain': 'Cannot create a vault on a drain-only (superseded) package era.',
  'vaultEra.createUseLatest': 'New vaults require the latest V2 package era.',
  'field.system': 'IotaSystemState (staking)',
  'net.status.ok':
    'Network: protocol {{proto}} (max {{max}}), chain {{chain}} — OK for v1.38.1-rc / protocol 42.',
  'net.status.warn':
    'Network: protocol {{proto}} (max {{max}}), chain {{chain}} — upgrade CLI/SDK before epoch 752; see docs/TESTNET_v1.38.1-rc_PREP.md.',
  'net.status.error': 'Network check failed: {{msg}}',
  'log.vaultV1Deprecated':
    'This vault has no chain_id (V1). Republish V2 package, create a new vault, and update the vault ID — required for protocol 42.',
  'log.vaultV1LegacyMode':
    'V1 vault (no chain_id): withdraw/stake use legacy V1 payloads and the package id from this object (set above). For new vaults use V2.',
  'sa.title': 'Smart Account (experimental pack)',
  'sa.blurb':
    'Optional add-on (Option A: gas Smart Account). Enable with ?smartAccount=1. Does not replace PQ hybrid vault signing.',
  'sa.query': 'List Smart Accounts for gas public key',
  'sa.queryOk': 'Smart Account query: {{n}} id(s).',
  'sa.noneFound': '(none indexed for this public key)',
  'sa.unsupported': 'RPC does not expose Smart Accounts yet.',
  'sa.error': 'Smart Account:',
  'sa.bridgeNoPk': 'Smart Account lookup needs gas public key — use browser key or expert/same mnemonic, not CLI bridge.',
  'gasHelp.title': 'Gas address — what is it?',
  'gasHelp.p1':
    'Your <strong>normal IOTA wallet address</strong> from the <strong>IOTA CLI</strong> (active keystore). It pays fees and funds <strong>“Deposit”</strong> into the vault (step 4).',
  'gasHelp.how': 'How to get it:',
  'gasHelp.li1':
    'Choose <strong>IOTA CLI keystore</strong> → <strong>“Load gas address from CLI”</strong> (same as <code>iota client active-address</code>).',
  'gasHelp.li2': 'Or in terminal in <code>cli</code>: <code>iota client active-address</code>',
  'gasHelp.li3':
    'Get testnet IOTA from the <strong>faucet</strong> to this <code>0x…</code> address — not the vault object ID.',
  'gasHelp.note':
    'The gas address comes from the <strong>IOTA CLI keystore</strong> (not from the vault). Use the <strong>active</strong> key. It need not stay the same — a new gas wallet is fine if it has testnet IOTA and you keep the <strong>vault key</strong>.',
  'gas.legend': 'Pay gas',
  'gas.same': 'Same mnemonic (expert mode)',
  'gas.separate': 'Private key in browser (<code>iotaprivkey1…</code>)',
  'gas.bridge': '<strong>IOTA CLI keystore</strong> — key stays in CLI',
  'gasCliReq.title': 'IOTA CLI on this computer',
  'gasCliReq.body':
    '<strong>Bridge mode works because the official IOTA CLI is installed here</strong> (<code>iota</code> in PATH; keystore typically under <code>~/.iota</code>). On another PC you must install and configure the CLI first (testnet, key, faucet), or choose <strong>private key in browser</strong> for small testnet amounts only. Your <code>.pqvault</code> travels with you; the gas wallet is per machine (CLI keystore or an exported gas key).',
  'field.gasKey': 'Gas private key',
  'btn.loadGas': 'Load gas address from CLI',
  'warn.gasBrowser.html':
    '<strong>Key in browser RAM</strong> Only small testnet amounts. Prefer CLI bridge.',
  'gas.label': 'Active gas address (CLI keystore)',
  'btn.copy': 'Copy',
  'gas.faucetHint': 'Faucet &amp; vault deposits: IOTA must sit here (not only on vault ID).',
  'gas.balance': 'Gas balance',
  'btn.refreshBalance': 'Refresh balance',
  'gas.depositHint':
    'For <strong>deposit</strong>: choose amount below this balance; leave a little for transaction fees.',
  'p2.prev': '← Keys',
  'p2.next': 'Next: Vault →',
  'p3.title': 'Vault on-chain',
  'p3.hint':
    '<strong>Normal case (returning):</strong> enter existing vault ID — do not recreate every time.',
  'p3.paths.title': 'Two paths',
  'p3.have.key': 'Already have vault',
  'p3.have.val':
    'Paste <strong>vault object ID</strong> below → <strong>“Next: Operate”</strong>. Do <em>not</em> click “Create new vault”.',
  'p3.first.key': 'First time',
  'p3.first.val':
    'Once <strong>“Create new vault”</strong> — then <strong>copy and save</strong> the <code>0x…</code> ID offline. Next time you must paste it again here.',
  'field.vaultId': 'Vault object ID (existing or after creation)',
  'warn.saveVaultId.html':
    '<strong>Save the vault ID</strong> The app does <em>not</em> store the object ID permanently. On the next start (new tab, closed tab, cleared session, or without <strong>remember for this session</strong>) this field is empty. <strong>Copy the ID now</strong> and keep it with your <code>.pqvault</code> backup.',
  'warn.saveVaultIdStep4.html':
    '<strong>Your vault ID</strong> — save it; after the next start you must enter it again in step 3.',
  'btn.copyVaultId': 'Copy vault ID',
  'log.vaultIdCopied': 'Vault ID copied to clipboard.',
  'log.vaultIdCopyEmpty': 'No vault ID — enter or create one in step 3.',
  'log.vaultIdSave':
    'Important: copy and save the vault object ID (step 3) — it will not reappear automatically next time.',
  'warn.sameKey.html':
    '<strong>Same vault key</strong> Withdraw only with the profile/mnemonic used when <em>creating</em> this vault. New vault = new object, empty balance.',
  'p3.idNotAddr.title': 'Vault ID ≠ wallet address',
  'p3.idNotAddr.text':
    'The ID identifies the object in explorer and app — not a receive address for simple transfers.',
  'p3.create.summary': 'First time: create new vault on-chain',
  'p3.create.hint':
    'Only if you have <strong>no</strong> vault ID yet. Creates empty <code>PQVault</code>; ID appears above — <strong>copy and save it immediately</strong>.',
  'btn.createVault': 'Create new vault',
  'p3.prev': '← Network',
  'p3.next': 'Next: Operate →',
  'p4.title': 'Operate vault',
  'p4.hint': 'Deposit, withdraw, stake — withdrawals are final.',
  'warn.close.html':
    '<strong>Before closing</strong> PQ verification may take 10–30 s. Then: <strong>clear session</strong> and close tab.',
  'metric.balance': 'Balance',
  'metric.nonce': 'Nonce',
  'metric.stakes': 'Stakes',
  'btn.refresh': 'Refresh',
  'btn.clearSession': 'Clear session',
  'depositGuide.title': 'Access & deposit — summary',
  'depositGuide.th.q': 'Question',
  'depositGuide.th.a': 'Answer',
  'depositGuide.q1': 'Vault contents?',
  'depositGuide.a1': 'Only with <strong>vault key</strong> (profile/mnemonic, step 1) + some gas',
  'depositGuide.q2': 'Gas address only?',
  'depositGuide.a2': '<strong>No</strong> — no withdraw; at most deposit/fees',
  'depositGuide.q3': 'Change gas address?',
  'depositGuide.a3': '<strong>Yes</strong> (new CLI key) — vault backup still required',
  'depositGuide.q4': 'View balance only?',
  'depositGuide.a4': 'Explorer + vault object ID (read-only, no key)',
  'depositGuide.deposit': '<strong>Deposit:</strong>',
  'depositGuide.d1': 'Gas address (step 2) → fund with testnet IOTA via faucet',
  'depositGuide.d2': 'Use <strong>Deposit</strong> here — from gas wallet into vault object',
  'gas.source': 'Gas wallet (deposit source)',
  'section.transfer': 'Transfer',
  'deposit.title': 'Deposit',
  'deposit.hint': 'Amount moves from gas wallet into the vault.',
  'field.amount': 'Amount (IOTA)',
  'btn.deposit': 'Deposit',
  'withdraw.title': 'Withdraw',
  'withdraw.warn.html':
    '<strong>Withdraw</strong> needs vault key (step 1). Gas address alone only pays the transaction.',
  'field.recipient': 'Recipient',
  'btn.withdraw': 'Withdraw',
  'section.staking': 'Staking',
  'stake.title': 'Stake',
  'field.validatorSelect': 'Validator (testnet, automatic)',
  'validators.aria': 'Choose validator from list',
  'validators.placeholderLoad': '— Click “Load validators” —',
  'validators.placeholder': '— Choose validator —',
  'btn.loadValidators': 'Load validators',
  'field.validator': 'Validator address (0x…, from list)',
  'stake.hint':
    'List from <code>iotax_getLatestIotaSystemState</code> (by voting power). Not an endorsement — DYOR.',
  'field.stakeMin': 'Amount (min. 1 IOTA)',
  'btn.stake': 'Stake',
  'unstake.title': 'Unstake',
  'field.stakedId': 'StakedIota ID',
  'btn.unstake': 'Unstake',
  'unstake.hint': 'ID from explorer / log after stake.',
  'sidebar.status': 'Status',
  'sidebar.keys': 'Vault key',
  'sidebar.gas': 'Gas / bridge',
  'sidebar.gasBal': 'Gas balance',
  'sidebar.vault': 'Vault ID',
  'sidebar.note':
    '<strong>Rule of thumb:</strong> Vault key = open vault. Gas = fuel card &amp; deposit source. Always back up the <code>.pqvault</code> profile (or mnemonic), not just the gas address.',
  'sidebar.hygiene':
    '<strong>Hygiene:</strong> After use step 4 → <strong>clear session</strong> → close tab. Keys otherwise stay in memory.',
  'sidebar.log': 'Log',
  'status.open': 'Open',
  'status.ready': 'Ready',
  'status.set': 'Set',
  'status.load': 'Load',
  'status.browser': 'Browser',
  'status.mnemonic': 'Mnemonic',
  'common.error': 'Error',
  'validators.loading': 'Loading…',
  'validators.active': '{{n}} active',
  'validators.log': 'Validators: {{n}} active (testnet).',
  'errors.amountMissing': 'Amount missing',
  'errors.amountInvalid': 'Invalid amount',
  'errors.mnemonicEmpty': 'Enter mnemonic or generate new.',
  'errors.mnemonicInvalid': 'Invalid mnemonic.',
  'errors.vaultSignCli': 'Vault signing only in CLI — step 1: profile or expert mode.',
  'errors.profileLocked': 'Profile not unlocked — load file and “Unlock profile”.',
  'errors.profileLockedStep':
    'Vault signing needs an unlocked profile. In step 1 choose your .pqvault, enter the passphrase, and click “Unlock profile”. (Reloading the page clears keys from memory.)',
  'warn.profileLockedStep4.html':
    '<strong>Profile not unlocked in this tab</strong> Stake, withdraw, and unstake need hybrid signatures from step 1: select <code>.pqvault</code>, passphrase, then <strong>Unlock profile</strong>. A saved vault ID alone is not enough.',
  'errors.passMismatch': 'Passphrases do not match.',
  'errors.passRequired': 'Enter passphrase.',
  'errors.noProfileFile': 'No profile file — create or choose file.',
  'errors.bridgeOnly': 'In bridge mode only the local CLI service signs',
  'errors.bridgeNotConnected': 'CLI bridge not connected — step 2: “Load gas address from CLI”',
  'errors.bridgeGasHttp': 'Bridge gas address: HTTP {{status}}',
  'errors.bridgeNoAddress': 'Bridge: invalid gas address',
  'errors.bridgeHttp': 'Bridge HTTP {{status}}',
  'errors.bridgeNoDigest': 'Bridge: no digest in response',
  'errors.invalidRpc': 'Invalid RPC URL',
  'errors.rpcProtocol': 'RPC must be http(s)',
  'errors.rpcHost': 'RPC allowed only on testnet (*.testnet.iota.cafe) or localhost',
  'errors.addrFormat': '{{label}}: expected 32-byte hex with 0x',
  'errors.privkeyFormat': 'Invalid iotaprivkey format',
  'log.noGasAddr': 'No gas address — load in step 2 first.',
  'log.gasCopied': 'Gas address copied to clipboard.',
  'log.copyFailed': 'Copy failed — select address manually.',
  'log.gasBalance': 'Gas balance:',
  'log.expertWarn': 'Warning: expert mode — mnemonic exposes full vault control.',
  'log.profileCreated': 'Profile created and downloaded — store .pqvault offline.',
  'native.saveProfileTitle': 'Save encrypted vault profile (.pqvault)',
  'busy.sign': 'Computing post-quantum signature (SLH-DSA)…',
  'busy.derive': 'Deriving hybrid keys…',
  'busy.createProfile': 'Creating and encrypting your vault profile…',
  'busy.unlock': 'Unlocking profile…',
  'busy.hint': 'This is normal: it takes a few seconds on a computer and up to ~30 s on a phone. Keep this page open.',
  'busy.elapsed': '{{s}} s',
  'log.profilePrefix': 'Profile:',
  'log.unlocked': 'Profile unlocked — keys only in tab memory.',
  'log.unlockPrefix': 'Unlock:',
  'log.mnemonicNew': 'New mnemonic (expert). Store offline.',
  'log.connecting': 'Connecting…',
  'log.bridgeActive': 'Bridge active — gas: {{addr}} (key never leaves CLI)',
  'log.bridgeConnected': 'Bridge connected: {{addr}}',
  'log.bridgeOffline': 'Bridge offline — run npm run ui:bridge',
  'log.bridgeError': 'Bridge error:',
  'confirm.newVault':
    'A vault ID is already in the field. A new vault is a second, empty object.\n\nCreate a NEW vault anyway?',
  'log.vaultCreated': 'Vault created. Digest: {{digest}}',
  'log.errorPrefix': 'Error:',
  'log.depositOk': 'Deposit OK: {{digest}}',
  'log.depositFail': 'Deposit failed:',
  'log.withdrawSending': 'Sending withdraw (PQ verify may take a while)…',
  'log.withdrawOk': 'Withdraw OK: {{digest}}',
  'log.withdrawFail': 'Withdraw failed:',
  'log.stakeSending': 'Sending stake…',
  'log.stakeOk': 'Stake OK: {{digest}} — StakedIota ID in explorer object changes',
  'log.stakeFail': 'Stake failed:',
  'log.unstakeSending': 'Sending unstake…',
  'log.unstakeOk': 'Unstake OK: {{digest}}',
  'log.unstakeFail': 'Unstake failed:',
  'log.sessionCleared': 'Session cleared (tab keys, mnemonic, profile traces).',
  'log.ready': 'Ready. Default: .pqvault profile — mnemonic in expert mode only.',
  'hint.fingerprint': 'Fingerprint {{fp}} — hybrid keys ready.',
  'hint.profileSession': 'Profile file from session — enter passphrase and “Unlock profile”.',
  'title.cliOnly': 'CLI only with profile or expert — otherwise use CLI',
  'label.gasAddress': 'Gas address',
  'label.recipient': 'Recipient',
  'label.validator': 'Validator',
  'label.systemState': 'System state',
  'label.stakedIota': 'StakedIota ID',
  'label.vaultId': 'Vault ID',
  'flow.eyebrow': 'YOUR IOTA. YOUR CONTROL.',
  'flow.title': 'Your vault, step by step.',
  'flow.intro': 'Set up access, connect a fee wallet, and create your personal vault.',
  'flow.1': 'Save your access',
  'flow.2': 'Connect fee wallet',
  'flow.3': 'Create or connect',
  'flow.4': 'Transfer & stake',
  'steps.1': 'Secure access',
  'steps.2': 'Connect wallet',
  'steps.3': 'Set up vault',
  'steps.4': 'Manage IOTA',
  'profile.pass': 'Passphrase (at least 10 characters)',
  'profile.create': 'Create & download access file',
  'hybridHelp.aria': 'Help: hybrid vault key and rotation',
  'hybridHelp.title': 'Hybrid key in the PQ vault profile',
  'hybridHelp.body':
    '<p>Your <code>.pqvault</code> file stores the <strong>hybrid private keys</strong> (Ed25519 + SLH-DSA). When you create a vault, the matching <strong>public keys</strong> are stored on-chain in your <code>PQVault</code> object.</p><p>With <code>rotate_keys</code> you can <strong>keep the same vault</strong> (same object ID, balance, stakes) but <strong>move to a new hybrid key pair</strong>. You must sign once with the <em>old</em> keys — afterwards only the <em>new</em> profile works.</p><p><strong>After rotation:</strong> back up the new file, unlock it in step 1, and <strong>securely delete the old file</strong> so it is not reused by mistake. Your gas wallet stays separate. Key rotation is available via CLI today, not in this wizard.</p>',
  'p1.title': 'First, secure your access',
  'p1.hint': 'Create an encrypted access file and keep a backup. You will need the file and your passphrase to access your vault.',
  'p1.next': 'Continue to wallet →',
};

const de: Dict = {
  'errors.keysMismatch': "Dieses Profil gehört nicht zu diesem Vault: Der Vault-Schlüssel auf der Chain ist ein anderer. Öffne das .pqvault, mit dem der Vault erstellt wurde (nicht ein später neu erzeugtes Profil).",
  'errors.abort4': "Betrag darf nicht 0 sein.",
  'errors.abort5': "Der Vault hat nicht genug Guthaben für diesen Betrag.",
  'errors.abort8': "Ed25519-Signatur abgelehnt: Profil passt nicht zum Vault, oder die Nonce hat sich zwischenzeitlich geändert. Aktualisiere den Vault und prüfe das Profil.",
  'errors.abort9': "Post-Quanten-Signatur (SLH-DSA) abgelehnt: Profil passt nicht zum Vault.",
  'errors.abort10': "Diese Stake-Position gehört nicht zum Vault.",
  'wiz.progress': "Schritt {{n}} von {{total}}",
  'wiz.next': "Weiter",
  'wiz.back': "Zurück",
  'wiz.start': "Los geht's",
  'wiz.log': "Protokoll",
  'wiz.close': "Schließen",
  'wiz.welcome.title': "Willkommen",
  'wiz.welcome.desc': "Dein Tresor für IOTA: Ed25519 plus Post-Quanten-Signatur, alles lokal auf diesem Handy. Nur Testnet.",
  'wiz.welcome.p1': "In 6 kurzen Schritten richtest du alles ein. Du brauchst:",
  'wiz.welcome.b1': "eine Profildatei (.pqvault) mit deinen Schlüsseln",
  'wiz.welcome.b2': "ein Gas-Wallet für die Netzwerkgebühren",
  'wiz.welcome.b3': "einen Vault, in dem dein Guthaben liegt",
  'wiz.access.title': "Zugang",
  'wiz.access.desc': "Dein Profil enthält die Schlüssel. Erstelle ein neues oder öffne ein vorhandenes.",
  'wiz.tab.new': "Neu erstellen",
  'wiz.tab.open': "Öffnen",
  'wiz.gate.keys': "Erstelle oder öffne zuerst dein Profil.",
  'wiz.gas.title': "Gas-Wallet",
  'wiz.gas.desc': "Gas bezahlt die Netzwerkgebühren. Schicke Testnet-IOTA an diese Adresse (Faucet).",
  'wiz.gas.empty': "Noch kein Gas-Wallet. Öffne zuerst im vorherigen Schritt dein Profil.",
  'wiz.gas.own': "Eigenen Gas-Key verwenden (optional)",
  'wiz.network.title': "Netzwerk",
  'wiz.network.desc': "Die Voreinstellungen passen für das IOTA-Testnet. Meist musst du nichts ändern.",
  'wiz.vault.title': "Vault",
  'wiz.vault.desc': "Erstelle einen neuen Vault oder trage die ID eines vorhandenen ein.",
  'wiz.vault.era': "Erweitert: Vault-Version",
  'wiz.gate.vault': "Erstelle einen Vault oder trage eine Vault-ID ein.",
  'wiz.actions.title': "Aktionen",
  'wiz.actions.desc': "Einzahlen, Abheben, Staken. Jede Aktion braucht beide Signaturen (10–30 s).",
  'wiz.act.deposit': "Einzahlen",
  'wiz.act.withdraw': "Abheben",
  'wiz.act.stake': "Staken",
  'wiz.act.unstake': "Unstake",
  'gas.addHint': "In diesem Profil ist noch kein Gas-Wallet. Füge eines hinzu (Profil wird neu exportiert), dann musst du nie wieder einen Gas-Key tippen.",
  'gas.addPass': "Profil-Passphrase",
  'btn.addGas': "Gas-Wallet im Profil erzeugen",
  'log.gasFromProfile': "Gas-Wallet aus dem Profil geladen — keine Key-Eingabe nötig.",
  'log.gasAdded': "Gas-Wallet hinzugefügt. Ersetze dein altes .pqvault-Backup durch die neu exportierte Datei.",
  ...en,
  'doc.title': 'Sav(e)IOTA (lokal)',
  'doc.description':
    'Sav(e)IOTA — Hybrid-Tresor für IOTA: Ed25519 + Post-Quantum, lokal. Zunächst Testnet — Mainnet nach Audit.',
  'hero.title': 'Sav(e)IOTA',
  'banner.html':
    '<strong>Nicht auditiert</strong> — nur Forschung. Kein Mainnet. Läuft ausschließlich auf <strong>127.0.0.1</strong>; keine Schlüssel an Dritte.',
  'hero.tagline':
    'Sav(e)IOTA — Hybrid-Tresor für IOTA: Ed25519 + Post-Quantum, lokal. Zunächst Testnet — Mainnet nach Audit.',
  'chip.local': 'Nur Ihr PC',
  'chip.profile': '.pqvault-Profil',
  'steps.aria': 'Fortschritt',
  'twoKeys.title': 'Zwei Schlüssel — wer öffnet den Tresor?',
  'twoKeys.intro':
    'Der PQ-Vault trennt <strong>Tresor-Rechte</strong> (Auszahlung, Stake) und <strong>Netzwerk-Gebühren</strong>. Beides brauchen Sie zum Arbeiten — aber nur eines sichert den Inhalt.',
  'twoKeys.th.key': 'Schlüssel',
  'twoKeys.th.use': 'Wofür',
  'twoKeys.th.loss': 'Verlieren?',
  'twoKeys.vault.key': 'Vault (Schritt 1)',
  'twoKeys.vault.use':
    '<code>.pqvault</code> / Mnemonic — <strong>einzig</strong> für Auszahlung &amp; Stake (Hybrid-Signatur)',
  'twoKeys.vault.loss': 'Tresor on-chain <strong>nicht mehr steuerbar</strong> — Backup Pflicht',
  'twoKeys.gas.key': 'Gas (Schritt 2)',
  'twoKeys.gas.use': 'CLI-Adresse — Gebühren, Faucet, <strong>Einzahlen</strong> aus dieser Wallet',
  'twoKeys.gas.loss': 'Neue CLI-Wallet möglich — <strong>Tresor geht trotzdem</strong>, wenn Vault-Backup da',
  'twoKeys.footer':
    '<strong>Nur Gas-Adresse reicht nicht</strong>, um an Vault-IOTA zu kommen. Ohne Vault-Schlüssel können Sie höchstens einzahlen oder Gebühren zahlen.',
  'warn.local.html':
    '<strong>Lokaler Browser</strong> Entsperrtes Profil = Schlüssel im Tab-Speicher. Gas über <strong>CLI-Bridge</strong>. <strong>Fertig?</strong> Schritt 4 → <strong>Sitzung löschen</strong> → Tab schließen.',
  'keymode.legend': 'Zugangsart',
  'keymode.profile.title': 'Profil-Datei',
  'keymode.profile.badge': 'Empfohlen',
  'keymode.cli.title': 'Nur CLI',
  'keymode.cli.desc': 'Signatur im Terminal',
  'keymode.cli.badge': 'Fortgeschritten',
  'keymode.expert.title': '24 Wörter',
  'keymode.expert.desc': 'Klassische Mnemonic',
  'keymode.expert.badge': 'Experte',
  'warn.backup.html':
    '<strong>Backup nicht vergessen</strong> Ohne <code>.pqvault</code> und Passphrase kein Zugriff auf Auszahlungen. Passphrase nie mit in die Cloud legen.',
  'profile.new': 'Neu anlegen',
  'profile.pass2': 'Wiederholen',
  'profile.open': 'Bestehend öffnen',
  'profile.file': '<code>.pqvault</code> wählen',
  'profile.unlock': 'Profil entsperren',
  'profile.passOnly': 'Passphrase',
  'warn.gasCli.html':
    '<strong>Gas ≠ Vault</strong> Gestohlenes Gas kann nicht auszahlen; der Vault-Schlüssel bleibt separat schützen.',
  'keyCli.title': 'Terminal-Befehle',
  'keyCli.hint2': 'Hier: Einzahlung &amp; Saldo mit <strong>CLI-Bridge</strong> (Schritt 2).',
  'warn.expert.html':
    '<strong>Volle Kontrolle bei Leak</strong> Wer die 24 Worte kennt, steuert den Tresor. Keine Fotos, kein Copy-Paste in Chats.',
  'expert.words': 'Englische Wortliste',
  'expert.gen': 'Neu erzeugen',
  'remember.label': 'Für diese Sitzung im Browser merken (unsicherer PC: aus)',
  'warn.remember.html':
    '<strong>Gespeichert in diesem Browser</strong> Andere auf dem PC können <code>sessionStorage</code> lesen. Danach: Schritt 4 → Sitzung löschen.',
  'roadmap.summary': 'Roadmap: weitere Verschlüsselung',
  'roadmap.1': 'Vault-Bridge — Signatur ohne Tab-Speicher',
  'roadmap.2': 'Passkey zum Entsperren',
  'roadmap.3': 'On-chain Delay vor Auszahlung',
  'p2.title': 'Netzwerk &amp; Gas',
  'p2.hint': 'Testnet-RPC und wie Transaktionsgebühren bezahlt werden.',
  'warn.rpc.html':
    '<strong>RPC &amp; Package prüfen</strong> Nur Allowlist-RPCs. Nur die UI aus diesem Repo auf localhost oder die App aus seinen GitHub-Releases verwenden.',
  'field.rpc': 'RPC (Testnet)',
  'field.vaultEra': 'Vault ungefähr angelegt (Publish-Zeitraum)',
  'vaultEra.auto': 'Automatisch (vom On-Chain-Objekt)',
  'vaultEra.autoHint':
    'Automatisch: Package nach „Vault aktualisieren“. Zeitraum wählen, wenn Sie sich an das Anlegedatum erinnern (wichtig für alte Vaults).',
  'vaultEra.drainHint':
    'Nur zum Leeren alter Vaults — das Package muss auf dem Netzwerk weiter existieren.',
  'vaultEra.createHint': 'Aktuelle Ära — für neue Vaults nach diesem Publish-Datum.',
  'vaultEra.applied': 'Package-ID für Publish-Zeitraum {{when}} gesetzt.',
  'vaultEra.noCreateDrain': 'Auf veraltetem Package (nur Leeren) kann kein neuer Vault erstellt werden.',
  'vaultEra.createUseLatest': 'Neue Vaults benötigen die aktuelle V2-Package-Ära.',
  'field.system': 'IotaSystemState (Staking)',
  'net.status.ok':
    'Netzwerk: Protokoll {{proto}} (max {{max}}), Chain {{chain}} — bereit für v1.38.1-rc / Protokoll 42.',
  'net.status.warn':
    'Netzwerk: Protokoll {{proto}} (max {{max}}), Chain {{chain}} — vor Epoch 752 CLI/SDK aktualisieren; siehe docs/TESTNET_v1.38.1-rc_PREP.md.',
  'net.status.error': 'Netzwerk-Check fehlgeschlagen: {{msg}}',
  'log.vaultV1Deprecated':
    'Dieser Vault hat kein chain_id (V1). V2-Package publishen, neuen Vault anlegen, Vault-ID aktualisieren — nötig für Protokoll 42.',
  'log.vaultV1LegacyMode':
    'V1-Vault (ohne chain_id): Auszahlung/Stake nutzen V1-Signaturen und die Package-ID dieses Objekts (oben gesetzt). Neue Vaults bitte mit V2 anlegen.',
  'sa.title': 'Smart Account (experimentelles Pack)',
  'sa.blurb':
    'Optionales Add-on (Option A: Gas-Smart-Account). Aktivierung mit ?smartAccount=1. Ersetzt nicht die PQ-Hybrid-Signatur.',
  'sa.query': 'Smart Accounts zur Gas-Public-Key suchen',
  'sa.queryOk': 'Smart-Account-Abfrage: {{n}} ID(s).',
  'sa.noneFound': '(keine für diesen Public Key indexiert)',
  'sa.unsupported': 'RPC bietet Smart Accounts noch nicht an.',
  'sa.error': 'Smart Account:',
  'sa.bridgeNoPk':
    'Smart-Account-Suche braucht Gas-Public-Key — Browser- oder Experten-/Mnemonic-Modus, nicht CLI-Bridge.',
  'gasHelp.title': 'Gas-Adresse — was ist das?',
  'gasHelp.p1':
    'Das ist Ihre <strong>normale IOTA-Wallet-Adresse</strong> aus der <strong>IOTA CLI</strong> (aktiver Keystore). Sie bezahlt Gebühren — und liefert das Geld für <strong>„Einzahlen“</strong> in den Tresor (Schritt 4).',
  'gasHelp.how': 'So bestimmen Sie sie:',
  'gasHelp.li1':
    'Modus <strong>IOTA CLI Keystore</strong> wählen → <strong>„Gas-Adresse von CLI laden“</strong> (entspricht <code>iota client active-address</code>).',
  'gasHelp.li2': 'Oder im Terminal im Ordner <code>cli</code>: <code>iota client active-address</code>',
  'gasHelp.li3':
    'Testnet-IOTA per <strong>Faucet</strong> genau auf diese <code>0x…</code>-Adresse holen — nicht auf die Vault-Objekt-ID.',
  'gasHelp.note':
    'Die Gas-Adresse entsteht aus dem <strong>IOTA-CLI-Keystore</strong> (nicht vom Tresor). Sie wählen sie nicht frei — Sie nutzen den <strong>aktiven</strong> Key. Muss nicht immer dieselbe bleiben: neue Gas-Wallet ist ok, solange Testnet-IOTA drauf liegt und Sie den <strong>Vault-Schlüssel</strong> behalten.',
  'gas.legend': 'Gas bezahlen',
  'gas.same': 'Dieselbe Mnemonic (Expertenmodus)',
  'gas.separate': 'Privatschlüssel im Browser (<code>iotaprivkey1…</code>)',
  'gas.bridge': '<strong>IOTA CLI Keystore</strong> — Schlüssel bleibt in der CLI',
  'gasCliReq.title': 'IOTA CLI auf diesem Rechner',
  'gasCliReq.body':
    '<strong>Der Bridge-Modus funktioniert, weil die IOTA CLI hier installiert ist</strong> (<code>iota</code> im PATH; Keystore z. B. unter <code>%USERPROFILE%\\.iota</code>). Auf jedem anderen Rechner müssen Sie die CLI zuerst installieren und einrichten (Testnet, Key, Faucet) — oder <strong>Privatschlüssel im Browser</strong> nur für wenig Testnet-IOTA wählen. Das <code>.pqvault</code>-Profil ist portabel; die Gas-Wallet gilt pro Rechner (CLI-Keystore oder exportierter Gas-Key).',
  'field.gasKey': 'Gas-Privatschlüssel',
  'btn.loadGas': 'Gas-Adresse von CLI laden',
  'warn.gasBrowser.html':
    '<strong>Key im Browser-RAM</strong> Nur wenig Testnet-IOTA. Besser: CLI-Bridge.',
  'gas.label': 'Aktive Gas-Adresse (CLI-Keystore)',
  'btn.copy': 'Kopieren',
  'gas.faucetHint': 'Faucet &amp; Einzahlungen in den Tresor: IOTA muss hier liegen (nicht nur auf der Vault-ID).',
  'gas.balance': 'Gas-Saldo',
  'btn.refreshBalance': 'Saldo aktualisieren',
  'gas.depositHint':
    'Für <strong>Einzahlen</strong>: Betrag unter diesem Saldo wählen; ein kleiner Rest bleibt für Transaktionsgebühren.',
  'p2.prev': '← Schlüssel',
  'p2.next': 'Weiter: Tresor →',
  'p3.title': 'Tresor on-chain',
  'p3.hint':
    '<strong>Normalfall (wiederkehrend):</strong> bestehende Vault-ID eintragen — nicht jedes Mal neu erstellen.',
  'p3.paths.title': 'Zwei Wege',
  'p3.have.key': 'Schon Tresor',
  'p3.have.val':
    '<strong>Vault-Objekt-ID</strong> unten einfügen → <strong>„Weiter: Betrieb“</strong>. Button „Neuen Tresor erstellen“ <em>nicht</em> klicken.',
  'p3.first.key': 'Erstes Mal',
  'p3.first.val':
    'Einmal <strong>„Neuen Tresor erstellen“</strong> — danach <strong>ID kopieren und sichern</strong> (<code>0x…</code>). Beim nächsten Mal hier wieder eintragen.',
  'field.vaultId': 'Vault-Objekt-ID (bestehend oder nach Erstellung)',
  'warn.saveVaultId.html':
    '<strong>Vault-ID sichern</strong> Die App speichert die Objekt-ID <em>nicht dauerhaft</em>. Beim nächsten Start (neuer Tab, Tab zu, Sitzung löschen oder ohne <strong>Für diese Sitzung merken</strong>) ist das Feld leer. <strong>ID jetzt kopieren</strong> und mit dem <code>.pqvault</code>-Backup aufbewahren.',
  'warn.saveVaultIdStep4.html':
    '<strong>Ihre Vault-ID</strong> — unbedingt notieren; beim nächsten Start in Schritt 3 wieder eintragen.',
  'btn.copyVaultId': 'Vault-ID kopieren',
  'log.vaultIdCopied': 'Vault-ID in Zwischenablage kopiert.',
  'log.vaultIdCopyEmpty': 'Keine Vault-ID — in Schritt 3 eintragen oder erstellen.',
  'log.vaultIdSave':
    'Wichtig: Vault-Objekt-ID kopieren und sichern (Schritt 3) — sie erscheint beim nächsten Start nicht von selbst.',
  'warn.sameKey.html':
    '<strong>Derselbe Vault-Schlüssel</strong> Auszahlung geht nur mit dem Profil/Mnemonic, das beim <em>Erstellen</em> dieses Tresors verwendet wurde. Neuer Tresor = neues Objekt, leerer Saldo.',
  'p3.idNotAddr.title': 'Vault-ID ≠ Wallet-Adresse',
  'p3.idNotAddr.text':
    'Die ID identifiziert das Objekt in Explorer und App — keine Empfangsadresse für einfache Überweisungen.',
  'p3.create.summary': 'Erstes Mal: neuen Tresor on-chain anlegen',
  'p3.create.hint':
    'Nur wenn Sie noch <strong>keine</strong> Vault-ID haben. Erzeugt ein neues leeres <code>PQVault</code>; die ID erscheint oben — <strong>sofort kopieren und sichern</strong>.',
  'btn.createVault': 'Neuen Tresor erstellen',
  'p3.prev': '← Netzwerk',
  'p3.next': 'Weiter: Betrieb →',
  'p4.title': 'Tresor bedienen',
  'p4.hint': 'Einzahlen, auszahlen, staken — Auszahlungen sind endgültig.',
  'warn.close.html':
    '<strong>Vor dem Schließen</strong> PQ-Verifikation kann 10–30 s dauern. Danach: <strong>Sitzung löschen</strong> und Tab schließen.',
  'metric.balance': 'Saldo',
  'btn.refresh': 'Aktualisieren',
  'btn.clearSession': 'Sitzung löschen',
  'depositGuide.title': 'Zugriff &amp; Einzahlung — Kurzfassung',
  'depositGuide.th.q': 'Frage',
  'depositGuide.th.a': 'Antwort',
  'depositGuide.q1': 'An Vault-Inhalt?',
  'depositGuide.a1': 'Nur mit <strong>Vault-Schlüssel</strong> (Profil/Mnemonic, Schritt 1) + etwas Gas',
  'depositGuide.q2': 'Nur mit Gas-Adresse?',
  'depositGuide.a2': '<strong>Nein</strong> — keine Auszahlung; höchstens Einzahlung/Gebühren',
  'depositGuide.q3': 'Gas-Adresse wechseln?',
  'depositGuide.a3': '<strong>Ja</strong> (neuer CLI-Key) — Vault-Backup weiter nötig',
  'depositGuide.q4': 'Nur Saldo sehen?',
  'depositGuide.a4': 'Explorer + Vault-Objekt-ID (lesen, ohne Schlüssel)',
  'depositGuide.deposit': '<strong>Einzahlen:</strong>',
  'depositGuide.d1': 'Gas-Adresse (Schritt 2) → Faucet mit Testnet-IOTA befüllen',
  'depositGuide.d2': 'Hier <strong>Einzahlen</strong> — Buchung von Gas-Wallet ins Vault-Objekt',
  'gas.source': 'Gas-Wallet (Quelle für Einzahlung)',
  'section.transfer': 'Transfer',
  'deposit.title': 'Einzahlung',
  'deposit.hint': 'Betrag wird von der Gas-Wallet in den Tresor gebucht.',
  'field.amount': 'Betrag (IOTA)',
  'btn.deposit': 'Einzahlen',
  'withdraw.title': 'Auszahlung',
  'withdraw.warn.html':
    '<strong>Auszahlung</strong> braucht den Vault-Schlüssel (Schritt 1). Die Gas-Adresse allein reicht nicht — sie bezahlt nur die Transaktion.',
  'field.recipient': 'Empfänger',
  'btn.withdraw': 'Auszahlen',
  'section.staking': 'Staking',
  'field.validatorSelect': 'Validator (Testnet, automatisch)',
  'validators.placeholderLoad': '— Bitte „Validatoren laden“ —',
  'validators.placeholder': '— Validator wählen —',
  'btn.loadValidators': 'Validatoren laden',
  'field.validator': 'Validator-Adresse (0x…, wird aus Liste übernommen)',
  'field.stakeMin': 'Betrag (min. 1 IOTA)',
  'unstake.hint': 'ID aus Explorer / Protokoll nach Stake.',
  'sidebar.status': 'Status',
  'sidebar.keys': 'Vault-Schlüssel',
  'sidebar.gasBal': 'Gas-Saldo',
  'sidebar.vault': 'Tresor-ID',
  'sidebar.note':
    '<strong>Merksatz:</strong> Vault-Schlüssel = Tresor öffnen. Gas = Benzinkarte &amp; Einzahl-Quelle. Backup immer das <code>.pqvault</code>-Profil (oder Mnemonic), nicht nur die Gas-Adresse.',
  'sidebar.hygiene':
    '<strong>Hygiene:</strong> Nach Nutzung Schritt 4 → <strong>Sitzung löschen</strong> → Tab schließen. Schlüssel bleiben sonst im Speicher.',
  'sidebar.log': 'Protokoll',
  'status.open': 'Offen',
  'status.ready': 'Bereit',
  'status.set': 'Gesetzt',
  'status.load': 'Laden',
  'common.error': 'Fehler',
  'validators.loading': 'Lade …',
  'validators.active': '{{n}} aktiv',
  'validators.log': 'Validatoren: {{n}} aktiv (Testnet).',
  'errors.amountMissing': 'Betrag fehlt',
  'errors.amountInvalid': 'Ungültiger Betrag',
  'errors.mnemonicEmpty': 'Bitte Mnemonic eingeben oder neu erzeugen.',
  'errors.mnemonicInvalid': 'Ungültige Mnemonic.',
  'errors.vaultSignCli': 'Vault-Signatur nur in der CLI — Schritt 1: Profil oder Expertenmodus wählen.',
  'errors.profileLocked': 'Profil noch nicht entsperrt — Datei laden und „Profil entsperren“.',
  'errors.profileLockedStep':
    'Tresor-Signatur braucht ein entsperrtes Profil. In Schritt 1: <code>.pqvault</code> wählen, Passphrase, dann <strong>Profil entsperren</strong>. (Seite neu laden löscht Schlüssel aus dem Speicher.)',
  'warn.profileLockedStep4.html':
    '<strong>Profil in diesem Tab nicht entsperrt</strong> Stake, Auszahlung und Unstake brauchen Hybrid-Signaturen aus Schritt 1: <code>.pqvault</code>, Passphrase, dann <strong>Profil entsperren</strong>. Nur die Vault-ID reicht nicht.',
  'errors.passMismatch': 'Passphrasen stimmen nicht überein.',
  'errors.passRequired': 'Passphrase eingeben.',
  'errors.noProfileFile': 'Keine Profil-Datei — erst anlegen oder Datei wählen.',
  'errors.bridgeOnly': 'Im Bridge-Modus signiert nur der lokale CLI-Dienst',
  'errors.bridgeNotConnected': 'CLI-Bridge nicht verbunden — Schritt 2: „Gas-Adresse von CLI laden“',
  'errors.bridgeGasHttp': 'Bridge Gas-Adresse: HTTP {{status}}',
  'errors.bridgeNoAddress': 'Bridge: keine gültige Gas-Adresse',
  'errors.bridgeHttp': 'Bridge HTTP {{status}}',
  'errors.bridgeNoDigest': 'Bridge: keine Digest-Antwort',
  'errors.invalidRpc': 'Ungültige RPC-URL',
  'errors.rpcProtocol': 'RPC muss http(s) sein',
  'errors.rpcHost': 'RPC nur Testnet (*.testnet.iota.cafe) oder localhost erlaubt',
  'errors.addrFormat': '{{label}}: 32-Byte-Hex mit 0x erwartet',
  'errors.privkeyFormat': 'Ungültiges iotaprivkey-Format',
  'log.noGasAddr': 'Keine Gas-Adresse — zuerst in Schritt 2 laden.',
  'log.gasCopied': 'Gas-Adresse in Zwischenablage kopiert.',
  'log.copyFailed': 'Kopieren fehlgeschlagen — Adresse manuell markieren.',
  'log.gasBalance': 'Gas-Saldo:',
  'log.expertWarn': 'Warnung: Expertenmodus — Mnemonic exponiert alle Vault-Rechte.',
  'log.profileCreated': 'Profil erzeugt und heruntergeladen — .pqvault offline sichern.',
  'native.saveProfileTitle': 'Verschlüsseltes Tresor-Profil (.pqvault) sichern',
  'busy.sign': 'Post-Quanten-Signatur (SLH-DSA) wird berechnet…',
  'busy.derive': 'Hybrid-Schlüssel werden abgeleitet…',
  'busy.createProfile': 'Tresor-Profil wird erzeugt und verschlüsselt…',
  'busy.unlock': 'Profil wird entsperrt…',
  'busy.hint': 'Das ist normal: am Computer einige Sekunden, am Handy bis zu ~30 s. Seite bitte geöffnet lassen.',
  'busy.elapsed': '{{s}} s',
  'log.unlocked': 'Profil entsperrt — Schlüssel nur im Tab-Speicher.',
  'log.unlockPrefix': 'Entsperren:',
  'log.mnemonicNew': 'Neue Mnemonic (Expertenmodus). Bitte offline sichern.',
  'log.connecting': 'Verbinde …',
  'log.bridgeActive': 'Bridge aktiv — Gas: {{addr}} (Schlüssel verlässt nicht den CLI-Dienst)',
  'log.bridgeOffline': 'Bridge offline — npm run ui:bridge starten',
  'log.bridgeError': 'Bridge-Fehler:',
  'confirm.newVault':
    'Im Feld steht bereits eine Vault-ID. Ein neuer Tresor ist ein zweites, leeres Objekt.\n\nTrotzdem einen NEUEN Tresor erstellen?',
  'log.vaultCreated': 'Tresor erstellt. Digest: {{digest}}',
  'log.errorPrefix': 'Fehler:',
  'log.depositOk': 'Einzahlung OK: {{digest}}',
  'log.depositFail': 'Einzahlung fehlgeschlagen:',
  'log.withdrawSending': 'Auszahlung senden (PQ-Verify kann dauern) …',
  'log.withdrawOk': 'Auszahlung OK: {{digest}}',
  'log.withdrawFail': 'Auszahlung fehlgeschlagen:',
  'log.stakeSending': 'Stake senden …',
  'log.stakeOk': 'Stake OK: {{digest}} — StakedIota-ID im Explorer unter Object Changes',
  'log.stakeFail': 'Stake fehlgeschlagen:',
  'log.unstakeSending': 'Unstake senden …',
  'log.unstakeOk': 'Unstake OK: {{digest}}',
  'log.unstakeFail': 'Unstake fehlgeschlagen:',
  'log.sessionCleared': 'Sitzung gelöscht (Schlüssel im Tab, Mnemonic, Profil-Spuren).',
  'log.ready': 'Bereit. Standard: .pqvault-Profil — Mnemonic nur im Expertenmodus.',
  'hint.fingerprint': 'Fingerprint {{fp}} — Hybrid-Schlüssel bereit.',
  'hint.profileSession': 'Profil-Datei aus Sitzung — bitte Passphrase eingeben und „Profil entsperren“.',
  'title.cliOnly': 'Nur mit Profil oder Expertenmodus — sonst CLI nutzen',
  'flow.eyebrow': 'DEINE IOTA. DEINE KONTROLLE.',
  'flow.title': 'Dein Tresor. Schritt für Schritt.',
  'flow.intro': 'Zugang sichern, Gebühren-Wallet verbinden und deinen eigenen Tresor einrichten.',
  'flow.1': 'Zugangsdatei sichern',
  'flow.2': 'Gebühren bezahlen',
  'flow.3': 'Erstellen oder verbinden',
  'flow.4': 'Überweisen & staken',
  'steps.1': 'Zugang sichern',
  'steps.2': 'Wallet verbinden',
  'steps.3': 'Tresor einrichten',
  'steps.4': 'IOTA verwalten',
  'profile.pass': 'Passphrase (mindestens 10 Zeichen)',
  'profile.create': 'Zugangsdatei erstellen & herunterladen',
  'hybridHelp.aria': 'Hilfe: Hybrid-Schlüssel und Rotation',
  'hybridHelp.title': 'Hybrid-Schlüssel im PQ-Vault-Profil',
  'hybridHelp.body':
    '<p>In der Datei <code>.pqvault</code> liegt Ihr <strong>Hybrid-Geheimschlüssel</strong> (Ed25519 + SLH-DSA). Beim Erstellen des Tresors werden die passenden <strong>öffentlichen Schlüssel</strong> on-chain im <code>PQVault</code>-Objekt gespeichert.</p><p>Mit <code>rotate_keys</code> können Sie <strong>dasselbe Vault</strong> (gleiche Objekt-ID, Saldo, Stakes) auf ein <strong>neues Hybrid-Schlüsselpaar umziehen</strong>. Dafür einmal mit den <em>alten</em> Schlüsseln signieren — danach gilt nur noch das <em>neue</em> Profil.</p><p><strong>Nach der Rotation:</strong> neues Profil sichern, in Schritt 1 entsperren und die <strong>alte Datei am besten löschen</strong> (sicher vernichten), damit keine Verwechslung oder Leak entsteht. Die Gas-Wallet bleibt getrennt. Schlüssel-Rotation derzeit über die CLI, nicht in diesem Assistenten.</p>',
  'p1.title': 'Sichere zuerst deinen Zugang',
  'p1.hint': 'Erstelle eine verschlüsselte Zugangsdatei und bewahre eine Sicherung auf. Für deinen Tresor brauchst du die Datei und deine Passphrase.',
  'p1.next': 'Weiter zur Wallet →',
};

const es: Dict = {
  'errors.keysMismatch': "Este perfil no pertenece a esta bóveda: la clave de la bóveda en la cadena es otra. Abre el .pqvault con el que se creó la bóveda.",
  'errors.abort4': "El importe no puede ser 0.",
  'errors.abort5': "La bóveda no tiene saldo suficiente.",
  'errors.abort8': "Firma Ed25519 rechazada: el perfil no coincide con la bóveda o el nonce cambió. Actualiza la bóveda y revisa el perfil.",
  'errors.abort9': "Firma post-cuántica (SLH-DSA) rechazada: el perfil no coincide con la bóveda.",
  'errors.abort10': "Esta posición de stake no pertenece a la bóveda.",
  'wiz.progress': "Paso {{n}} de {{total}}",
  'wiz.next': "Siguiente",
  'wiz.back': "Atrás",
  'wiz.start': "Empezar",
  'wiz.log': "Registro",
  'wiz.close': "Cerrar",
  'wiz.welcome.title': "Bienvenido",
  'wiz.welcome.desc': "Tu bóveda para IOTA: Ed25519 más firma post-cuántica, todo local en este móvil. Solo testnet.",
  'wiz.welcome.p1': "Configura todo en 6 pasos cortos. Necesitas:",
  'wiz.welcome.b1': "un archivo de perfil (.pqvault) con tus claves",
  'wiz.welcome.b2': "un monedero de gas para las comisiones",
  'wiz.welcome.b3': "una bóveda donde guardar tus fondos",
  'wiz.access.title': "Acceso",
  'wiz.access.desc': "Tu perfil contiene las claves. Crea uno nuevo o abre uno existente.",
  'wiz.tab.new': "Crear nuevo",
  'wiz.tab.open': "Abrir",
  'wiz.gate.keys': "Primero crea o abre tu perfil.",
  'wiz.gas.title': "Monedero de gas",
  'wiz.gas.desc': "El gas paga las comisiones. Envía IOTA de testnet a esta dirección (faucet).",
  'wiz.gas.empty': "Aún no hay monedero de gas. Abre antes tu perfil en el paso anterior.",
  'wiz.gas.own': "Usar mi propia clave de gas (opcional)",
  'wiz.network.title': "Red",
  'wiz.network.desc': "Los valores por defecto sirven para la testnet de IOTA. Normalmente no cambias nada.",
  'wiz.vault.title': "Bóveda",
  'wiz.vault.desc': "Crea una bóveda nueva o introduce el ID de una existente.",
  'wiz.vault.era': "Avanzado: versión de la bóveda",
  'wiz.gate.vault': "Crea una bóveda o introduce un ID.",
  'wiz.actions.title': "Acciones",
  'wiz.actions.desc': "Depositar, retirar, stake. Cada acción necesita ambas firmas (10–30 s).",
  'wiz.act.deposit': "Depositar",
  'wiz.act.withdraw': "Retirar",
  'wiz.act.stake': "Stake",
  'wiz.act.unstake': "Unstake",
  'gas.addHint': "Este perfil aún no tiene monedero de gas. Añade uno (se reexporta el perfil) y no tendrás que escribir ninguna clave de gas.",
  'gas.addPass': "Frase de contraseña del perfil",
  'btn.addGas': "Crear monedero de gas en el perfil",
  'log.gasFromProfile': "Monedero de gas cargado desde el perfil — sin introducir claves.",
  'log.gasAdded': "Monedero de gas añadido. Sustituye tu copia .pqvault antigua por el archivo recién exportado.",
  ...en,
  'doc.title': 'Sav(e)IOTA (local)',
  'doc.description':
    'Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.',
  'hero.title': 'Sav(e)IOTA',
  'banner.badge': 'PoC Testnet',
  'banner.html':
    '<strong>No auditado</strong> — solo investigación. Sin mainnet. Solo en <strong>127.0.0.1</strong>; las claves no se envían a terceros.',
  'hero.tagline':
    'Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.',
  'chip.local': 'Solo su PC',
  'chip.profile': 'Perfil .pqvault',
  'lang.label': 'Idioma',
  'steps.aria': 'Progreso',
  'twoKeys.title': 'Dos claves — ¿quién abre la bóveda?',
  'twoKeys.intro':
    'La bóveda PQ separa <strong>derechos de bóveda</strong> (retiro, stake) y <strong>comisiones de red</strong>. Necesita ambos para operar — solo uno protege el contenido.',
  'twoKeys.th.key': 'Clave',
  'twoKeys.th.use': 'Para qué',
  'twoKeys.th.loss': '¿Si se pierde?',
  'twoKeys.vault.key': 'Bóveda (paso 1)',
  'twoKeys.vault.use':
    '<code>.pqvault</code> / mnemónico — <strong>solo</strong> para retiro y stake (firma híbrida)',
  'twoKeys.vault.loss': 'Bóveda <strong>inutilizable on-chain</strong> — copia obligatoria',
  'twoKeys.gas.key': 'Gas (paso 2)',
  'twoKeys.gas.use': 'Dirección CLI — comisiones, faucet, <strong>depósitos</strong> desde esta wallet',
  'twoKeys.gas.loss': 'Nueva wallet CLI OK — <strong>la bóveda sigue</strong> si hay backup de bóveda',
  'twoKeys.footer':
    '<strong>Solo la dirección gas</strong> no da acceso al IOTA de la bóveda. Sin clave de bóveda solo puede depositar o pagar comisiones.',
  'warn.local.html':
    '<strong>Navegador local</strong> Perfil desbloqueado = claves en memoria del tab. Gas vía <strong>bridge CLI</strong>. <strong>¿Terminó?</strong> Paso 4 → <strong>Borrar sesión</strong> → cerrar tab.',
  'keymode.legend': 'Método de acceso',
  'keymode.profile.title': 'Archivo de perfil',
  'keymode.profile.desc': '<code>.pqvault</code> + frase de paso',
  'keymode.profile.badge': 'Recomendado',
  'keymode.cli.title': 'Solo CLI',
  'keymode.cli.desc': 'Firmar en terminal',
  'keymode.cli.badge': 'Avanzado',
  'keymode.expert.title': '24 palabras',
  'keymode.expert.desc': 'Mnemónico clásico',
  'keymode.expert.badge': 'Experto',
  'warn.backup.html':
    '<strong>No olvide el backup</strong> Sin <code>.pqvault</code> y frase de paso no hay retiros. Nunca suba la frase a la nube.',
  'profile.new': 'Crear nuevo',
  'profile.pass2': 'Repetir',
  'profile.open': 'Abrir existente',
  'profile.file': 'Elegir <code>.pqvault</code>',
  'profile.unlock': 'Desbloquear perfil',
  'profile.passOnly': 'Frase de paso',
  'warn.gasCli.html':
    '<strong>Gas ≠ bóveda</strong> Gas robado no puede retirar; proteja la clave de bóveda aparte.',
  'keyCli.title': 'Comandos de terminal',
  'keyCli.hint2': 'Aquí: depósito y saldo con <strong>bridge CLI</strong> (paso 2).',
  'warn.expert.html':
    '<strong>Control total si filtra</strong> Quien tenga las 24 palabras controla la bóveda. Sin fotos ni pegar en chats.',
  'expert.title': 'Mnemónico',
  'expert.words': 'Lista de palabras en inglés',
  'expert.gen': 'Generar nuevo',
  'remember.label': 'Recordar en esta sesión del navegador (desactivar en PCs compartidos)',
  'warn.remember.html':
    '<strong>Guardado en este navegador</strong> Otros en el PC pueden leer <code>sessionStorage</code>. Luego: paso 4 → borrar sesión.',
  'roadmap.summary': 'Hoja de ruta: más cifrado',
  'roadmap.1': 'Vault bridge — firmar sin memoria del tab',
  'roadmap.2': 'Passkey para desbloquear',
  'roadmap.3': 'Retardo on-chain antes del retiro',
  'p2.title': 'Red y gas',
  'p2.hint': 'RPC testnet y cómo se pagan las comisiones.',
  'warn.rpc.html':
    '<strong>Revise RPC y package</strong> Solo RPC en lista permitida. Use solo la UI de este repo en localhost o la app de sus releases de GitHub.',
  'field.rpc': 'RPC (testnet)',
  'field.vaultEra': 'Bóveda creada aprox. (época de publicación)',
  'vaultEra.auto': 'Auto (desde objeto on-chain)',
  'vaultEra.autoHint':
    'Auto usa el package tras actualizar la bóveda. Elija la época si recuerda cuándo la creó (útil años después).',
  'vaultEra.drainHint':
    'Solo para vaciar bóvedas antiguas — el package debe seguir existiendo en la red.',
  'vaultEra.createHint': 'Época actual — para bóvedas nuevas tras esta fecha de publicación.',
  'vaultEra.applied': 'Package ID fijado para época {{when}}.',
  'vaultEra.noCreateDrain': 'No se puede crear bóveda en un package solo para vaciar (obsoleto).',
  'vaultEra.createUseLatest': 'Las bóvedas nuevas requieren la época V2 más reciente.',
  'field.system': 'IotaSystemState (staking)',
  'net.status.ok':
    'Red: protocolo {{proto}} (máx. {{max}}), chain {{chain}} — OK para v1.38.1-rc / protocolo 42.',
  'net.status.warn':
    'Red: protocolo {{proto}} (máx. {{max}}), chain {{chain}} — actualice CLI/SDK antes de epoch 752; véase docs/TESTNET_v1.38.1-rc_PREP.md.',
  'net.status.error': 'Error al comprobar la red: {{msg}}',
  'log.vaultV1Deprecated':
    'Esta bóveda no tiene chain_id (V1). Publique V2, cree una bóveda nueva y actualice el ID — requerido para protocolo 42.',
  'log.vaultV1LegacyMode':
    'Bóveda V1 (sin chain_id): retiro/stake usan firmas V1 y el package id del objeto (arriba). Para bóvedas nuevas use V2.',
  'sa.title': 'Smart Account (paquete experimental)',
  'sa.blurb':
    'Complemento opcional (opción A: gas Smart Account). Active con ?smartAccount=1. No sustituye la firma híbrida PQ.',
  'sa.query': 'Listar Smart Accounts de la clave pública gas',
  'sa.queryOk': 'Consulta Smart Account: {{n}} id(s).',
  'sa.noneFound': '(ninguno indexado para esta clave pública)',
  'sa.unsupported': 'El RPC aún no expone Smart Accounts.',
  'sa.error': 'Smart Account:',
  'sa.bridgeNoPk':
    'La búsqueda requiere la clave pública gas — use clave en navegador o mnemónico, no el bridge CLI.',
  'gasHelp.title': 'Dirección gas — ¿qué es?',
  'gasHelp.p1':
    'Su <strong>dirección normal de wallet IOTA</strong> desde la <strong>CLI IOTA</strong> (keystore activo). Paga comisiones y financia <strong>“Depósito”</strong> en la bóveda (paso 4).',
  'gasHelp.how': 'Cómo obtenerla:',
  'gasHelp.li1':
    'Elija <strong>Keystore CLI IOTA</strong> → <strong>“Cargar dirección gas desde CLI”</strong> (igual que <code>iota client active-address</code>).',
  'gasHelp.li2': 'O en terminal en <code>cli</code>: <code>iota client active-address</code>',
  'gasHelp.li3':
    'Obtenga IOTA testnet del <strong>faucet</strong> en esta dirección <code>0x…</code> — no el ID del objeto bóveda.',
  'gasHelp.note':
    'La dirección gas viene del <strong>keystore CLI IOTA</strong> (no de la bóveda). Use la clave <strong>activa</strong>. Puede cambiar de wallet gas si tiene IOTA testnet y conserva la <strong>clave de bóveda</strong>.',
  'gas.legend': 'Pagar gas',
  'gas.same': 'Mismo mnemónico (modo experto)',
  'gas.separate': 'Clave privada en el navegador (<code>iotaprivkey1…</code>)',
  'gas.bridge': '<strong>Keystore CLI IOTA</strong> — la clave permanece en la CLI',
  'gasCliReq.title': 'CLI IOTA en este equipo',
  'gasCliReq.body':
    '<strong>El modo bridge funciona porque la CLI oficial de IOTA está instalada aquí</strong> (<code>iota</code> en el PATH; keystore suele estar en <code>~/.iota</code>). En otro PC debe instalar y configurar la CLI primero (testnet, clave, faucet), o elegir <strong>clave privada en el navegador</strong> solo para poco IOTA testnet. Su <code>.pqvault</code> es portátil; la wallet gas es por equipo (keystore CLI o clave gas exportada).',
  'field.gasKey': 'Clave privada gas',
  'btn.loadGas': 'Cargar dirección gas desde CLI',
  'warn.gasBrowser.html':
    '<strong>Clave en RAM del navegador</strong> Solo poco IOTA testnet. Mejor: bridge CLI.',
  'gas.label': 'Dirección gas activa (keystore CLI)',
  'btn.copy': 'Copiar',
  'gas.faucetHint': 'Faucet y depósitos: el IOTA debe estar aquí (no solo en el ID de bóveda).',
  'gas.balance': 'Saldo gas',
  'btn.refreshBalance': 'Actualizar saldo',
  'gas.depositHint':
    'Para <strong>depósito</strong>: elija un importe menor a este saldo; deje algo para comisiones.',
  'p2.prev': '← Claves',
  'p2.next': 'Siguiente: Bóveda →',
  'p3.title': 'Bóveda on-chain',
  'p3.hint':
    '<strong>Caso normal (recurrente):</strong> introduzca el ID existente — no cree uno nuevo cada vez.',
  'p3.paths.title': 'Dos caminos',
  'p3.have.key': 'Ya tiene bóveda',
  'p3.have.val':
    'Pegue el <strong>ID del objeto bóveda</strong> abajo → <strong>“Siguiente: Operar”</strong>. No pulse “Crear bóveda nueva”.',
  'p3.first.key': 'Primera vez',
  'p3.first.val':
    'Una vez <strong>“Crear bóveda nueva”</strong> — luego <strong>copie y guarde</strong> el ID <code>0x…</code>. La próxima vez debe pegarlo aquí de nuevo.',
  'field.vaultId': 'ID objeto bóveda (existente o tras creación)',
  'warn.saveVaultId.html':
    '<strong>Guarde el ID de la bóveda</strong> La app <em>no</em> guarda el ID del objeto de forma permanente. En el próximo inicio (nueva pestaña, pestaña cerrada, sesión borrada o sin <strong>recordar en esta sesión</strong>) el campo queda vacío. <strong>Copie el ID ahora</strong> junto con su backup <code>.pqvault</code>.',
  'warn.saveVaultIdStep4.html':
    '<strong>Su ID de bóveda</strong> — guárdelo; en el próximo inicio debe introducirlo otra vez en el paso 3.',
  'btn.copyVaultId': 'Copiar ID de bóveda',
  'log.vaultIdCopied': 'ID de bóveda copiado al portapapeles.',
  'log.vaultIdCopyEmpty': 'Sin ID de bóveda — introdúzcalo o créelo en el paso 3.',
  'log.vaultIdSave':
    'Importante: copie y guarde el ID del objeto bóveda (paso 3) — no reaparecerá automáticamente la próxima vez.',
  'warn.sameKey.html':
    '<strong>Misma clave de bóveda</strong> Retiro solo con el perfil/mnemónico usado al <em>crear</em> esta bóveda. Nueva bóveda = objeto nuevo, saldo vacío.',
  'p3.idNotAddr.title': 'ID bóveda ≠ dirección wallet',
  'p3.idNotAddr.text':
    'El ID identifica el objeto en el explorador y la app — no es dirección de recepción para transferencias simples.',
  'p3.create.summary': 'Primera vez: crear bóveda nueva on-chain',
  'p3.create.hint':
    'Solo si aún <strong>no</strong> tiene ID de bóveda. Crea un <code>PQVault</code> vacío; el ID aparece arriba — <strong>cópielo y guárdelo al instante</strong>.',
  'btn.createVault': 'Crear bóveda nueva',
  'p3.prev': '← Red',
  'p3.next': 'Siguiente: Operar →',
  'p4.title': 'Operar bóveda',
  'p4.hint': 'Depositar, retirar, stake — los retiros son definitivos.',
  'warn.close.html':
    '<strong>Antes de cerrar</strong> La verificación PQ puede tardar 10–30 s. Luego: <strong>borrar sesión</strong> y cerrar tab.',
  'metric.balance': 'Saldo',
  'btn.refresh': 'Actualizar',
  'btn.clearSession': 'Borrar sesión',
  'depositGuide.title': 'Acceso y depósito — resumen',
  'depositGuide.th.q': 'Pregunta',
  'depositGuide.th.a': 'Respuesta',
  'depositGuide.q1': '¿Contenido de bóveda?',
  'depositGuide.a1': 'Solo con <strong>clave de bóveda</strong> (perfil/mnemónico, paso 1) + algo de gas',
  'depositGuide.q2': '¿Solo dirección gas?',
  'depositGuide.a2': '<strong>No</strong> — sin retiro; como máximo depósito/comisiones',
  'depositGuide.q3': '¿Cambiar dirección gas?',
  'depositGuide.a3': '<strong>Sí</strong> (nueva clave CLI) — backup de bóveda sigue necesario',
  'depositGuide.q4': '¿Solo ver saldo?',
  'depositGuide.a4': 'Explorador + ID objeto bóveda (solo lectura, sin clave)',
  'depositGuide.deposit': '<strong>Depósito:</strong>',
  'depositGuide.d1': 'Dirección gas (paso 2) → faucet con IOTA testnet',
  'depositGuide.d2': 'Use <strong>Depósito</strong> aquí — de wallet gas al objeto bóveda',
  'gas.source': 'Wallet gas (origen del depósito)',
  'section.transfer': 'Transferencia',
  'deposit.title': 'Depósito',
  'deposit.hint': 'El importe pasa de la wallet gas a la bóveda.',
  'field.amount': 'Importe (IOTA)',
  'btn.deposit': 'Depositar',
  'withdraw.title': 'Retiro',
  'withdraw.warn.html':
    '<strong>Retiro</strong> requiere clave de bóveda (paso 1). Solo gas paga la transacción.',
  'field.recipient': 'Destinatario',
  'btn.withdraw': 'Retirar',
  'section.staking': 'Staking',
  'field.validatorSelect': 'Validador (testnet, automático)',
  'validators.placeholderLoad': '— Pulse “Cargar validadores” —',
  'validators.placeholder': '— Elija validador —',
  'btn.loadValidators': 'Cargar validadores',
  'field.validator': 'Dirección validador (0x…, desde lista)',
  'field.stakeMin': 'Importe (mín. 1 IOTA)',
  'unstake.hint': 'ID del explorador / registro tras stake.',
  'sidebar.status': 'Estado',
  'sidebar.keys': 'Clave bóveda',
  'sidebar.gasBal': 'Saldo gas',
  'sidebar.vault': 'ID bóveda',
  'sidebar.note':
    '<strong>Regla:</strong> Clave bóveda = abrir bóveda. Gas = combustible y origen de depósito. Guarde el perfil <code>.pqvault</code> (o mnemónico), no solo la dirección gas.',
  'sidebar.hygiene':
    '<strong>Higiene:</strong> Tras usar paso 4 → <strong>borrar sesión</strong> → cerrar tab. Las claves quedan en memoria.',
  'sidebar.log': 'Registro',
  'status.open': 'Abierto',
  'status.ready': 'Listo',
  'status.set': 'Definido',
  'status.load': 'Cargar',
  'common.error': 'Error',
  'validators.loading': 'Cargando…',
  'validators.active': '{{n}} activos',
  'validators.log': 'Validadores: {{n}} activos (testnet).',
  'errors.amountMissing': 'Falta importe',
  'errors.amountInvalid': 'Importe inválido',
  'errors.mnemonicEmpty': 'Introduzca mnemónico o genere uno nuevo.',
  'errors.mnemonicInvalid': 'Mnemónico inválido.',
  'errors.vaultSignCli': 'Firma de bóveda solo en CLI — paso 1: perfil o modo experto.',
  'errors.profileLocked': 'Perfil no desbloqueado — cargue archivo y “Desbloquear perfil”.',
  'errors.profileLockedStep':
    'Firmar en la bóveda requiere perfil desbloqueado. Paso 1: elija <code>.pqvault</code>, contraseña, luego <strong>Desbloquear perfil</strong>. (Recargar la página borra las claves de memoria.)',
  'warn.profileLockedStep4.html':
    '<strong>Perfil no desbloqueado en esta pestaña</strong> Stake, retiro y unstake requieren firmas del paso 1: <code>.pqvault</code>, contraseña, <strong>Desbloquear perfil</strong>. Solo el ID de bóveda no basta.',
  'errors.passMismatch': 'Las frases de paso no coinciden.',
  'errors.passRequired': 'Introduzca frase de paso.',
  'errors.noProfileFile': 'Sin archivo de perfil — cree o elija archivo.',
  'errors.bridgeOnly': 'En modo bridge solo firma el servicio CLI local',
  'errors.bridgeNotConnected': 'Bridge CLI no conectado — paso 2: “Cargar dirección gas desde CLI”',
  'errors.bridgeGasHttp': 'Dirección gas bridge: HTTP {{status}}',
  'errors.bridgeNoAddress': 'Bridge: dirección gas inválida',
  'errors.bridgeHttp': 'Bridge HTTP {{status}}',
  'errors.bridgeNoDigest': 'Bridge: sin digest en la respuesta',
  'errors.invalidRpc': 'URL RPC inválida',
  'errors.rpcProtocol': 'RPC debe ser http(s)',
  'errors.rpcHost': 'RPC solo testnet (*.testnet.iota.cafe) o localhost',
  'errors.addrFormat': '{{label}}: se espera hex de 32 bytes con 0x',
  'errors.privkeyFormat': 'Formato iotaprivkey inválido',
  'log.noGasAddr': 'Sin dirección gas — cargue primero en paso 2.',
  'log.gasCopied': 'Dirección gas copiada al portapapeles.',
  'log.copyFailed': 'Error al copiar — seleccione la dirección manualmente.',
  'log.gasBalance': 'Saldo gas:',
  'log.expertWarn': 'Aviso: modo experto — el mnemónico expone control total de la bóveda.',
  'log.profileCreated': 'Perfil creado y descargado — guarde .pqvault offline.',
  'native.saveProfileTitle': 'Guardar perfil cifrado de la bóveda (.pqvault)',
  'busy.sign': 'Calculando firma post-cuántica (SLH-DSA)…',
  'busy.derive': 'Derivando claves híbridas…',
  'busy.createProfile': 'Creando y cifrando el perfil de la bóveda…',
  'busy.unlock': 'Desbloqueando perfil…',
  'busy.hint': 'Es normal: unos segundos en un ordenador y hasta ~30 s en un teléfono. Mantenga esta página abierta.',
  'busy.elapsed': '{{s}} s',
  'log.unlocked': 'Perfil desbloqueado — claves solo en memoria del tab.',
  'log.unlockPrefix': 'Desbloqueo:',
  'log.mnemonicNew': 'Mnemónico nuevo (experto). Guárdelo offline.',
  'log.connecting': 'Conectando…',
  'log.bridgeActive': 'Bridge activo — gas: {{addr}} (la clave no sale de la CLI)',
  'log.bridgeOffline': 'Bridge offline — ejecute npm run ui:bridge',
  'log.bridgeError': 'Error de bridge:',
  'confirm.newVault':
    'Ya hay un ID de bóveda en el campo. Una bóveda nueva es un segundo objeto vacío.\n\n¿Crear una bóveda NUEVA de todos modos?',
  'log.vaultCreated': 'Bóveda creada. Digest: {{digest}}',
  'log.errorPrefix': 'Error:',
  'log.depositOk': 'Depósito OK: {{digest}}',
  'log.depositFail': 'Depósito fallido:',
  'log.withdrawSending': 'Enviando retiro (verificación PQ puede tardar)…',
  'log.withdrawOk': 'Retiro OK: {{digest}}',
  'log.withdrawFail': 'Retiro fallido:',
  'log.stakeSending': 'Enviando stake…',
  'log.stakeOk': 'Stake OK: {{digest}} — ID StakedIota en cambios de objeto del explorador',
  'log.stakeFail': 'Stake fallido:',
  'log.unstakeSending': 'Enviando unstake…',
  'log.unstakeOk': 'Unstake OK: {{digest}}',
  'log.unstakeFail': 'Unstake fallido:',
  'log.sessionCleared': 'Sesión borrada (claves del tab, mnemónico, rastros de perfil).',
  'log.ready': 'Listo. Por defecto: perfil .pqvault — mnemónico solo en modo experto.',
  'hint.fingerprint': 'Fingerprint {{fp}} — claves híbridas listas.',
  'hint.profileSession': 'Archivo de perfil de la sesión — introduzca frase y “Desbloquear perfil”.',
  'title.cliOnly': 'Solo con perfil o experto — si no, use CLI',
  'label.recipient': 'Destinatario',
  'flow.eyebrow': 'TUS IOTA. TU CONTROL.',
  'flow.title': 'Tu bóveda, paso a paso.',
  'flow.intro': 'Protege el acceso, conecta una cartera para comisiones y crea tu bóveda.',
  'flow.1': 'Guarda tu acceso',
  'flow.2': 'Paga las comisiones',
  'flow.3': 'Crea o conecta',
  'flow.4': 'Transfiere y delega',
  'steps.1': 'Proteger acceso',
  'steps.2': 'Conectar cartera',
  'steps.3': 'Crear bóveda',
  'steps.4': 'Gestionar IOTA',
  'profile.pass': 'Contraseña (al menos 10 caracteres)',
  'profile.create': 'Crear y descargar archivo de acceso',
  'hybridHelp.aria': 'Ayuda: clave híbrida y rotación',
  'hybridHelp.title': 'Clave híbrida en el perfil PQ vault',
  'hybridHelp.body':
    '<p>El archivo <code>.pqvault</code> guarda las <strong>claves privadas híbridas</strong> (Ed25519 + SLH-DSA). Al crear la bóveda, las <strong>claves públicas</strong> correspondientes quedan on-chain en su objeto <code>PQVault</code>.</p><p>Con <code>rotate_keys</code> puede <strong>mantener la misma bóveda</strong> (mismo ID, saldo, stakes) y <strong>migrar a un nuevo par híbrido</strong>. Debe firmar una vez con las claves <em>antiguas</em>; después solo vale el perfil <em>nuevo</em>.</p><p><strong>Tras la rotación:</strong> guarde el archivo nuevo, ábralo en el paso 1 y <strong>elimine el archivo antiguo</strong> de forma segura para evitar confusiones o fugas. La wallet gas sigue separada. La rotación hoy es por CLI, no en este asistente.</p>',
  'p1.title': 'Primero, protege tu acceso',
  'p1.hint': 'Crea un archivo de acceso cifrado y guarda una copia. Necesitarás el archivo y la contraseña para acceder a tu bóveda.',
  'p1.next': 'Continuar a la cartera →',
};

const catalogs: Record<Locale, Dict> = { en, de, es };

let locale: Locale = 'en';
const listeners = new Set<() => void>();

function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'de' || stored === 'es') return stored;
  } catch {
    /* ignore */
  }
  const n = navigator.language.toLowerCase();
  if (n.startsWith('de')) return 'de';
  if (n.startsWith('es')) return 'es';
  return 'en';
}

export function getLocale(): Locale {
  return locale;
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const dict = catalogs[locale];
  let s = dict[key] ?? catalogs.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replaceAll(`{{${k}}}`, String(v));
    }
  }
  return s;
}

export function onLocaleChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setLocale(next: Locale) {
  if (next === locale) return;
  locale = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore */
  }
  applyI18n();
  listeners.forEach((fn) => fn());
}

export function applyI18n() {
  const lang = locale === 'de' ? 'de' : locale === 'es' ? 'es' : 'en';
  document.documentElement.lang = lang;
  document.title = t('doc.title');

  const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (meta) meta.content = t('doc.description');

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (key) el.innerHTML = t(key);
  });

  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-i18n-placeholder]').forEach(
    (el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.placeholder = t(key);
    },
  );

  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria');
    if (key) el.setAttribute('aria-label', t(key));
  });

  document.querySelectorAll<HTMLButtonElement>('.lang-tab').forEach((btn) => {
    const loc = btn.getAttribute('data-locale') as Locale;
    const active = loc === locale;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

export function initI18n() {
  locale = detectLocale();
  document.querySelectorAll<HTMLButtonElement>('.lang-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const loc = btn.getAttribute('data-locale') as Locale;
      if (loc === 'en' || loc === 'de' || loc === 'es') setLocale(loc);
    });
  });
  applyI18n();
}

/** Map security/assert English-German error substrings to i18n keys when thrown from security.ts */
export function securityErrorMessage(err: Error): string {
  const m = err.message;
  if (m === 'Ungültige RPC-URL' || m === 'Invalid RPC URL') return t('errors.invalidRpc');
  if (m === 'RPC muss http(s) sein' || m === 'RPC must be http(s)') return t('errors.rpcProtocol');
  if (m.includes('testnet.iota.cafe') || m.includes('localhost'))
    return t('errors.rpcHost');
  if (m.includes('iotaprivkey')) return t('errors.privkeyFormat');
  if (m.includes('0x erwartet') || m.includes('hex with 0x')) {
    const label = m.split(':')[0]?.trim() ?? t('label.gasAddress');
    return t('errors.addrFormat', { label });
  }
  return m;
}