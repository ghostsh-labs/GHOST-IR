window.GHOST = window.GHOST || {};

const DEMO_STORAGE_ID = 'demo_ir_2025';
const DEMO_VERSION = 3;

GHOST.buildDemoCaseState = function() {
  const now = GHOST.formatDate(new Date());
  return {
    meta: {
      caseId: 'IR-2025-001',
      title: 'IR-2025 — Operation Shadow Relay',
      analyst: 'Demo Analyst',
      classification: 'TLP:GREEN',
      status: 'IN PROGRESS',
      description: 'Full synthetic IR: spearphish → Quick Assist hands-on-keyboard → RDP/SMB lateral movement → DCSync on DC01 → VSS wipe on backup tier → DNS tunnel exfil. Canvas shows 15 artifact hosts with investigation notes and IOC path highlighting.',
      created: now,
      updated: now,
      demoVersion: DEMO_VERSION
    },
    iocPane: { x: -420, y: 20 },
    devices: [
      {
        id: 'dev1', name: 'WORKSTATION-07', type: 'workstation', scope: 'confirmed', x: 20, y: 300,
        events: [
          { id: 'e01', ts: '2025-06-09 18:22:11', action: 'User opened invoice_Q2.docx.lnk from spearphish', severity: 'medium', source: 'Defender', mitre: ['T1566.001'], iocs: ['ioc6'] },
          { id: 'e02', ts: '2025-06-09 18:24:55', action: 'PowerShell -enc spawned from WINWORD parent', severity: 'high', source: 'Sentinel', mitre: ['T1059.001'], iocs: ['ioc7'] },
          { id: 'e03', ts: '2025-06-10 01:55:44', action: 'Quick Assist session accepted from 198.51.100.42', severity: 'high', source: 'EventLog', mitre: ['T1219'], iocs: ['ioc1', 'ioc8'] },
          { id: 'e04', ts: '2025-06-10 01:58:02', action: 'ditto_tunnel.exe dropped to %AppData%\\Microsoft\\Teams\\', severity: 'high', source: 'Sentinel', mitre: ['T1036.005'], iocs: ['ioc3', 'ioc4'] },
          { id: 'e05', ts: '2025-06-10 02:01:33', action: 'Outbound RDP 3389 to JUMP-SRV02', severity: 'medium', source: 'Firewall', mitre: ['T1021.001'], iocs: [] }
        ]
      },
      {
        id: 'dev2', name: 'VPN-GW01', type: 'network', scope: 'suspected', x: 20, y: 80,
        events: [
          { id: 'e06', ts: '2025-06-10 01:52:18', action: 'VPN auth success — svc_backup from 198.51.100.42', severity: 'high', source: 'VPN Logs', mitre: ['T1133'], iocs: ['ioc1', 'ioc9'] },
          { id: 'e07', ts: '2025-06-10 02:03:44', action: 'Split-tunnel bypass attempt to 198.51.100.42:53', severity: 'medium', source: 'FW-PERIM01', mitre: ['T1071.004'], iocs: ['ioc1', 'ioc2'] }
        ]
      },
      {
        id: 'dev3', name: 'FW-PERIM01', type: 'network', scope: 'out', x: 200, y: 20,
        events: [
          { id: 'e08', ts: '2025-06-10 01:56:10', action: 'DNS tunnel heuristic — 198.51.100.42 UDP/53 high entropy', severity: 'high', source: 'Firewall', mitre: ['T1071.004'], iocs: ['ioc1', 'ioc2'] },
          { id: 'e09', ts: '2025-06-10 02:19:55', action: 'Blocked SMB egress to 185.220.101.33', severity: 'medium', source: 'Firewall', mitre: ['T1048'], iocs: ['ioc10'] }
        ]
      },
      {
        id: 'dev4', name: 'WORKSTATION-12', type: 'workstation', scope: 'confirmed', x: 200, y: 380,
        events: [
          { id: 'e10', ts: '2025-06-10 02:08:17', action: 'PsExec remote service install from WORKSTATION-07', severity: 'high', source: 'Sentinel', mitre: ['T1021.002'], iocs: ['ioc11'] },
          { id: 'e11', ts: '2025-06-10 02:11:42', action: 'Mimikatz sekurlsa::logonpasswords in memory', severity: 'critical', source: 'EDR', mitre: ['T1003.001'], iocs: ['ioc12'] },
          { id: 'e12', ts: '2025-06-10 02:14:08', action: 'RDP to JUMP-SRV02 with harvested creds', severity: 'high', source: 'EventLog', mitre: ['T1021.001', 'T1550.002'], iocs: [] }
        ]
      },
      {
        id: 'dev5', name: 'JUMP-SRV02', type: 'server', scope: 'confirmed', x: 380, y: 200,
        events: [
          { id: 'e13', ts: '2025-06-10 02:12:55', action: 'Interactive logon — CORP\\j.smith (unusual for jump host)', severity: 'medium', source: 'EventLog', mitre: ['T1078'], iocs: ['ioc9'] },
          { id: 'e14', ts: '2025-06-10 02:15:30', action: 'SMB admin$ write — paexec.exe staged', severity: 'high', source: 'Sentinel', mitre: ['T1021.002', 'T1105'], iocs: ['ioc11'] },
          { id: 'e15', ts: '2025-06-10 02:18:44', action: 'RDP chain to FS-CORP01 and SQL-PROD01', severity: 'high', source: 'EventLog', mitre: ['T1021.001'], iocs: [] }
        ]
      },
      {
        id: 'dev6', name: 'FS-CORP01', type: 'server', scope: 'confirmed', x: 560, y: 340,
        events: [
          { id: 'e16', ts: '2025-06-10 02:20:11', action: 'PsExec remote shell — whoami /all, net group', severity: 'high', source: 'Sentinel', mitre: ['T1021.002', 'T1083'], iocs: ['ioc11'] },
          { id: 'e17', ts: '2025-06-10 02:22:48', action: 'Archive staging 14.2 GB in \\IT\\_staging\\export.zip', severity: 'high', source: 'DLP', mitre: ['T1041'], iocs: ['ioc13'] },
          { id: 'e18', ts: '2025-06-10 02:25:03', action: 'Scheduled task "WindowsUpdateCheck" persistence', severity: 'medium', source: 'Sentinel', mitre: ['T1053.005'], iocs: ['ioc14'] }
        ]
      },
      {
        id: 'dev7', name: 'SQL-PROD01', type: 'server', scope: 'confirmed', x: 560, y: 160,
        events: [
          { id: 'e19', ts: '2025-06-10 02:21:05', action: 'xp_cmdshell enabled via sa credential', severity: 'critical', source: 'SQL Audit', mitre: ['T1059.003'], iocs: ['ioc15'] },
          { id: 'e20', ts: '2025-06-10 02:23:19', action: 'Bulk export HR.Payroll table to CSV', severity: 'high', source: 'DLP', mitre: ['T1041'], iocs: [] },
          { id: 'e21', ts: '2025-06-10 02:26:41', action: 'LSASS dump via comsvcs.dll MiniDump', severity: 'critical', source: 'EDR', mitre: ['T1003.001'], iocs: ['ioc12'] }
        ]
      },
      {
        id: 'dev8', name: 'EXCH-MAIL01', type: 'server', scope: 'confirmed', x: 560, y: 20,
        events: [
          { id: 'e22', ts: '2025-06-10 02:28:12', action: 'Mailbox search — 340 messages exfil keyword "acquisition"', severity: 'high', source: 'M365', mitre: ['T1114'], iocs: [] },
          { id: 'e23', ts: '2025-06-10 02:30:55', action: 'New-InboxRule forwarding to external Gmail', severity: 'high', source: 'M365', mitre: ['T1114.003'], iocs: ['ioc16'] }
        ]
      },
      {
        id: 'dev9', name: 'WIN-DC01', type: 'server', scope: 'confirmed', x: 760, y: 120,
        events: [
          { id: 'e24', ts: '2025-06-10 02:32:18', action: 'DCSync — DRSUAPI replication from JUMP-SRV02', severity: 'critical', source: 'Sentinel', mitre: ['T1003.006'], iocs: [] },
          { id: 'e25', ts: '2025-06-10 02:34:44', action: 'Golden ticket indicators — krbtgt NTLM anomaly', severity: 'critical', source: 'Sentinel', mitre: ['T1558.001'], iocs: ['ioc17'] },
          { id: 'e26', ts: '2025-06-10 02:36:02', action: 'NTDS.dit shadow copy via ntdsutil', severity: 'critical', source: 'Defender', mitre: ['T1003.003'], iocs: [] }
        ]
      },
      {
        id: 'dev10', name: 'WIN-DC02', type: 'server', scope: 'suspected', x: 760, y: 280,
        events: [
          { id: 'e27', ts: '2025-06-10 02:38:15', action: 'Replication partner change attempt blocked', severity: 'high', source: 'EventLog', mitre: ['T1003.006'], iocs: [] },
          { id: 'e28', ts: '2025-06-10 02:40:33', action: 'Suspicious LDAP query — (objectClass=trustedDomain)', severity: 'medium', source: 'Sentinel', mitre: ['T1087.002'], iocs: [] }
        ]
      },
      {
        id: 'dev11', name: 'BACKUP-VEEAM', type: 'server', scope: 'confirmed', x: 960, y: 200,
        events: [
          { id: 'e29', ts: '2025-06-10 02:42:11', action: 'vssadmin delete shadows /all /quiet', severity: 'critical', source: 'Defender', mitre: ['T1490'], iocs: ['ioc18'] },
          { id: 'e30', ts: '2025-06-10 02:43:28', action: 'wbadmin delete catalog — backup recovery inhibited', severity: 'critical', source: 'Defender', mitre: ['T1490'], iocs: [] },
          { id: 'e31', ts: '2025-06-10 02:45:01', action: 'Veeam service stopped via net stop', severity: 'high', source: 'EventLog', mitre: ['T1489'], iocs: [] }
        ]
      },
      {
        id: 'dev12', name: 'AAD-CONNECT', type: 'server', scope: 'suspected', x: 760, y: 420,
        events: [
          { id: 'e32', ts: '2025-06-10 02:46:44', action: 'Azure AD Connect sync account password spray', severity: 'high', source: 'Entra ID', mitre: ['T1110'], iocs: ['ioc9'] },
          { id: 'e33', ts: '2025-06-10 02:48:19', action: 'MSOL_* service principal credential export attempt', severity: 'critical', source: 'Sentinel', mitre: ['T1003'], iocs: [] }
        ]
      },
      {
        id: 'dev13', name: 'WSUS-SRV01', type: 'server', scope: 'suspected', x: 960, y: 380,
        events: [
          { id: 'e34', ts: '2025-06-10 02:50:02', action: 'Unsigned update package uploaded — update_kb503412.exe', severity: 'high', source: 'WSUS Logs', mitre: ['T1195.002'], iocs: ['ioc19', 'ioc20'] },
          { id: 'e35', ts: '2025-06-10 02:52:17', action: 'Client pull from WORKSTATION-07 — rejected by EDR', severity: 'medium', source: 'EDR', mitre: ['T1195.002'], iocs: ['ioc19'] }
        ]
      },
      {
        id: 'dev14', name: 'SENTINEL-CL', type: 'server', scope: 'out', x: 380, y: -40,
        events: [
          { id: 'e36', ts: '2025-06-10 02:54:33', action: 'Detection rule fired: DCSync + VSS within 15 min', severity: 'high', source: 'Sentinel', mitre: [], iocs: [] },
          { id: 'e37', ts: '2025-06-10 03:01:12', action: 'Case IR-2025-001 auto-created — 47 correlated alerts', severity: 'medium', source: 'SOAR', mitre: [], iocs: [] }
        ]
      },
      {
        id: 'dev15', name: 'C2-INFRA', type: 'external', scope: 'confirmed', x: 980, y: 20,
        events: [
          { id: 'e38', ts: '2025-06-10 01:56:10', action: 'DNS tunnel beacon — update-service.azureedge.net', severity: 'high', source: 'Threat Intel', mitre: ['T1071.004'], iocs: ['ioc1', 'ioc2', 'ioc5'] },
          { id: 'e39', ts: '2025-06-10 02:27:55', action: 'HTTPS callback POST /beacon — 2.1 MB exfil chunk', severity: 'high', source: 'Firewall', mitre: ['T1071.001', 'T1041'], iocs: ['ioc1', 'ioc5'] },
          { id: 'e40', ts: '2025-06-10 02:49:30', action: 'Tor exit node 185.220.101.33 — secondary channel', severity: 'medium', source: 'Threat Intel', mitre: ['T1090.003'], iocs: ['ioc10'] }
        ]
      }
    ],
    edges: [
      { id: 'ed1', a: 'dev1', b: 'dev2' },
      { id: 'ed2', a: 'dev1', b: 'dev5' },
      { id: 'ed3', a: 'dev1', b: 'dev4' },
      { id: 'ed4', a: 'dev1', b: 'dev15' },
      { id: 'ed5', a: 'dev2', b: 'dev3' },
      { id: 'ed6', a: 'dev2', b: 'dev15' },
      { id: 'ed7', a: 'dev4', b: 'dev5' },
      { id: 'ed8', a: 'dev5', b: 'dev6' },
      { id: 'ed9', a: 'dev5', b: 'dev7' },
      { id: 'ed10', a: 'dev5', b: 'dev8' },
      { id: 'ed11', a: 'dev5', b: 'dev9' },
      { id: 'ed12', a: 'dev6', b: 'dev9' },
      { id: 'ed13', a: 'dev7', b: 'dev9' },
      { id: 'ed14', a: 'dev9', b: 'dev10' },
      { id: 'ed15', a: 'dev9', b: 'dev11' },
      { id: 'ed16', a: 'dev9', b: 'dev12' },
      { id: 'ed17', a: 'dev6', b: 'dev13' },
      { id: 'ed18', a: 'dev3', b: 'dev14' },
      { id: 'ed19', a: 'dev9', b: 'dev15' },
      { id: 'ed20', a: 'dev11', b: 'dev15' }
    ],
    notes: [
      { id: 'n1', x: -80, y: 240, text: 'Patient zero: WORKSTATION-07\nSpearphish → Quick Assist\nAttacker IP 198.51.100.42' },
      { id: 'n2', x: 140, y: 300, text: 'Hands-on-keyboard confirmed\nQuick Assist + ditto_tunnel RAT\nTreat as active adversary' },
      { id: 'n3', x: 340, y: 100, text: 'Jump host pivot\nj.smith creds likely harvested\nRDP chain to tier-1 servers' },
      { id: 'n4', x: 700, y: 60, text: 'DOMAIN COMPROMISE\nDCSync on DC01 @ 02:32\nReset krbtgt ×2 before recovery' },
      { id: 'n5', x: 900, y: 120, text: 'Impact phase detected\nVSS + wbadmin wipe on BACKUP-VEEAM\nPrep for ransomware?' },
      { id: 'n6', x: 520, y: 460, text: 'C2: DNS tunnel + HTTPS beacon\nExfil ~14 GB from file server\nBlock 198.51.100.42 at perimeter' },
      { id: 'n7', x: 180, y: -20, text: 'SOC timeline\n02:54 correlated detection\nContainment in progress' }
    ],
    canvasLinks: [
      { id: 'cl1', aType: 'note', aId: 'n1', bType: 'dev', bId: 'dev1' },
      { id: 'cl2', aType: 'note', aId: 'n1', bType: 'dev', bId: 'dev2' },
      { id: 'cl3', aType: 'note', aId: 'n2', bType: 'dev', bId: 'dev1' },
      { id: 'cl4', aType: 'note', aId: 'n2', bType: 'dev', bId: 'dev4' },
      { id: 'cl5', aType: 'note', aId: 'n3', bType: 'dev', bId: 'dev5' },
      { id: 'cl6', aType: 'note', aId: 'n4', bType: 'dev', bId: 'dev9' },
      { id: 'cl7', aType: 'note', aId: 'n4', bType: 'dev', bId: 'dev10' },
      { id: 'cl8', aType: 'note', aId: 'n5', bType: 'dev', bId: 'dev11' },
      { id: 'cl9', aType: 'note', aId: 'n6', bType: 'dev', bId: 'dev6' },
      { id: 'cl10', aType: 'note', aId: 'n6', bType: 'dev', bId: 'dev15' },
      { id: 'cl11', aType: 'note', aId: 'n7', bType: 'dev', bId: 'dev14' },
      { id: 'cl12', aType: 'note', aId: 'n3', bType: 'dev', bId: 'dev6' }
    ],
    iocs: [
      { id: 'ioc1', type: 'ip', value: '198.51.100.42', notes: 'Primary C2 — Quick Assist + DNS tunnel', intel: 'TI: bulletproof host, linked to FIN7 tooling', status: 'malicious' },
      { id: 'ioc2', type: 'domain', value: 'update-service.azureedge.net', notes: 'DNS tunnel front domain', intel: 'Registered 2025-05-28, privacy-protected', status: 'malicious' },
      { id: 'ioc3', type: 'file', value: 'ditto_tunnel.exe', notes: 'RAT masquerading as clipboard mgr', intel: null, status: 'malicious' },
      { id: 'ioc4', type: 'hash', value: 'a3f1d2c9e4b7f0a1d2c9e4b7f0a1d2c9e4b7f0a1d2c9e4b7f0a1d2c9e4b7f0', notes: 'ditto_tunnel.exe SHA256', intel: 'VT: 34/72 malicious', status: 'malicious' },
      { id: 'ioc5', type: 'url', value: 'https://198.51.100.42/beacon', notes: 'HTTPS C2 callback endpoint', intel: null, status: 'blocked' },
      { id: 'ioc6', type: 'file', value: 'invoice_Q2.docx.lnk', notes: 'Spearphish lure — finance dept', intel: null, status: 'malicious' },
      { id: 'ioc7', type: 'hash', value: 'f8e2b1c04d9a7e3f6b2c8d1a5e9f0b3c7d2e6a1f4b8c0d5e9a2f6b1c4d8e0a3', notes: 'Malicious PowerShell stager', intel: null, status: 'malicious' },
      { id: 'ioc8', type: 'ip', value: '203.0.113.88', notes: 'Quick Assist relay observed', intel: null, status: 'suspicious' },
      { id: 'ioc9', type: 'file', value: 'svc_backup', notes: 'Account name in VPN logs — tracked under Accounts', intel: null, status: 'malicious' },
      { id: 'ioc10', type: 'ip', value: '185.220.101.33', notes: 'Tor exit — secondary exfil', intel: 'Known Tor exit node', status: 'suspicious' },
      { id: 'ioc11', type: 'file', value: 'paexec.exe', notes: 'Renamed PsExec for lateral movement', intel: null, status: 'malicious' },
      { id: 'ioc12', type: 'file', value: 'mimikatz_x64.exe', notes: 'Credential dumping tool', intel: 'Signed binary abuse attempt failed', status: 'malicious' },
      { id: 'ioc13', type: 'file', value: 'export.zip', notes: 'Staged exfil archive on FS-CORP01', intel: null, status: 'hunting' },
      { id: 'ioc14', type: 'file', value: 'WindowsUpdateCheck.xml', notes: 'Scheduled task persistence', intel: null, status: 'malicious' },
      { id: 'ioc15', type: 'file', value: 'sqlcmd_payload.ps1', notes: 'xp_cmdshell dropper', intel: null, status: 'malicious' },
      { id: 'ioc16', type: 'email', value: 'forward-acq@gmail.com', notes: 'Exchange exfil forwarding rule', intel: null, status: 'malicious' },
      { id: 'ioc17', type: 'hash', value: 'b7c4e9f2a1d8e5c3b0f6a9d2e7c1b4f8a3d6e9c2b5f0a8d1e4c7b9f2a5d8e1c4', notes: 'Kerberos ticket anomaly signature', intel: null, status: 'suspicious' },
      { id: 'ioc18', type: 'file', value: 'vssadmin.exe', notes: 'Shadow copy deletion command line', intel: null, status: 'noise' },
      { id: 'ioc19', type: 'file', value: 'update_kb503412.exe', notes: 'Malicious WSUS package', intel: null, status: 'blocked' },
      { id: 'ioc20', type: 'hash', value: 'c1d4e7f0a3b6c9d2e5f8a1b4c7d0e3f6a9b2c5d8e1f4a7b0c3d6e9f2a5b8c1d4', notes: 'update_kb503412.exe SHA256', intel: 'VT: 41/72 malicious', status: 'malicious' }
    ],
    accounts: [
      { id: 'acc1', name: 'svc_backup', type: 'service', upn: 'svc_backup@corp.local', sid: 'S-1-5-21-1000-2000-3000-1105', privileged: true, scope: 'confirmed', status: 'compromised', notes: 'VPN auth from C2 IP; used for initial remote access. Rotate + disable pending.' },
      { id: 'acc2', name: 'CORP\\j.smith', type: 'user', upn: 'j.smith@corp.local', sid: 'S-1-5-21-1000-2000-3000-4521', privileged: false, scope: 'confirmed', status: 'compromised', notes: 'Patient-zero user; Mimikatz harvest on WORKSTATION-12; interactive on JUMP-SRV02.' },
      { id: 'acc3', name: 'CORP\\krbtgt', type: 'service', upn: '', sid: 'S-1-5-21-1000-2000-3000-502', privileged: true, scope: 'confirmed', status: 'suspected', notes: 'Golden ticket indicators post-DCSync. Schedule dual krbtgt reset after full containment.' },
      { id: 'acc4', name: 'sa (SQL-PROD01)', type: 'service', upn: '', sid: '', privileged: true, scope: 'confirmed', status: 'compromised', notes: 'xp_cmdshell enabled via sa; rotate SQL sa and audit linked servers.' },
      { id: 'acc5', name: 'MSOL_* sync', type: 'cloud', upn: 'sync_aadc@corp.onmicrosoft.com', sid: '', privileged: true, scope: 'suspected', status: 'suspected', notes: 'AAD Connect password spray / credential export attempt.' },
      { id: 'acc6', name: 'CORP\\helpdesk.ops', type: 'admin', upn: 'helpdesk.ops@corp.local', sid: 'S-1-5-21-1000-2000-3000-8810', privileged: true, scope: 'out', status: 'clean', notes: 'Reviewed — no evidence of abuse; left in clean/out-of-scope for this case.' }
    ],
    decisions: [
      { id: 'dec1', type: 'comms', ts: '2025-06-10 02:56:00', author: 'Demo Analyst', text: 'Incident bridge opened; CISO + Legal notified of possible domain compromise.' },
      { id: 'dec2', type: 'decision', ts: '2025-06-10 03:05:00', author: 'Demo Analyst', text: 'Authorize network isolation of WORKSTATION-07 and JUMP-SRV02. Preserve power state for memory imaging.' },
      { id: 'dec3', type: 'action', ts: '2025-06-10 03:12:00', author: 'Demo Analyst', text: 'Blocked 198.51.100.42 and update-service.azureedge.net at perimeter FW-PERIM01.' },
      { id: 'dec4', type: 'decision', ts: '2025-06-10 03:18:00', author: 'Legal', text: 'Legal hold on EXCH-MAIL01 mailboxes and FS-CORP01 \\IT\\_staging share.' },
      { id: 'dec5', type: 'action', ts: '2025-06-10 03:25:00', author: 'Demo Analyst', text: 'Disabled VPN account svc_backup; forced sign-out of j.smith sessions pending password reset.' },
      { id: 'dec6', type: 'comms', ts: '2025-06-10 03:40:00', author: 'Demo Analyst', text: 'Executive update: DCSync confirmed; assume full AD risk until krbtgt dual-reset. No ransomware note yet.' }
    ],
    evidence: [
      { id: 'ev1', type: 'memory', label: 'WORKSTATION-07 memory image', hash: 'e7a1b2c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcd', location: '\\\\forensics\\IR-2025-001\\ws07.mem', acquiredAt: '2025-06-10 03:08:00', acquiredBy: 'Demo Analyst', notes: 'Acquired prior to isolation; write-blocker N/A (live RAM).' },
      { id: 'ev2', type: 'disk', label: 'JUMP-SRV02 disk image', hash: 'f0e1d2c3b4a5968778695a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4', location: '\\\\forensics\\IR-2025-001\\jump02.e01', acquiredAt: '2025-06-10 03:30:00', acquiredBy: 'Demo Analyst', notes: 'E01; bag tag #IR-12.' },
      { id: 'ev3', type: 'edr', label: 'Sentinel package — WORKSTATION-12', hash: '', location: 'Ticket SEC-8841 / Sentinel investigation export', acquiredAt: '2025-06-10 03:15:00', acquiredBy: 'Demo Analyst', notes: 'Includes Mimikatz detection timeline.' },
      { id: 'ev4', type: 'mailbox', label: 'EXCH-MAIL01 search export (acquisition keywords)', hash: 'aa11bb22cc33dd44ee55ff6677889900aa11bb22cc33dd44ee55ff6677889900', location: 'JIRA-4412 attachment', acquiredAt: '2025-06-10 03:35:00', acquiredBy: 'Legal', notes: '340 messages; CoC signed by Legal.' }
    ],
    handoff: 'CURRENT: Domain compromise via DCSync; patient zero WORKSTATION-07; active C2 198.51.100.42 (blocked).\nCONTAINMENT: WS07 + JUMP isolated; svc_backup disabled; FW blocks in place.\nNEXT 3:\n  1) Dual krbtgt reset after remaining session purge\n  2) Rotate j.smith + SQL sa; audit Entra sync account\n  3) Hunt remaining hosts for ditto_tunnel / paexec\nBLIND SPOTS: Full RDP session inventory incomplete; cloud mail rules partially reviewed; backup integrity not yet validated post-VSS wipe.',
    containment: null,
    theories: [
      {
        id: 'th1',
        title: 'Initial access via spearphish + Quick Assist',
        confidence: 'Confirmed',
        body: 'Finance user opened invoice_Q2.docx.lnk on WORKSTATION-07. Within minutes PowerShell stager ran, then attacker established Quick Assist from 198.51.100.42 for hands-on-keyboard control.',
        evidence: ['e01', 'e02', 'e03', 'e04'],
        created: '2025-06-10T03:05:00.000Z'
      },
      {
        id: 'th2',
        title: 'Lateral movement via RDP and PsExec from jump host',
        confidence: 'Likely',
        body: 'Attacker pivoted WORKSTATION-07 → WORKSTATION-12 via PsExec, harvested creds with Mimikatz, then used JUMP-SRV02 as staging for RDP/SMB access to file, SQL, and mail tiers.',
        evidence: ['e10', 'e11', 'e13', 'e14', 'e15', 'e16'],
        created: '2025-06-10T03:10:00.000Z'
      },
      {
        id: 'th3',
        title: 'Domain-wide credential theft via DCSync',
        confidence: 'Confirmed',
        body: 'DCSync executed against WIN-DC01 from JUMP-SRV02 at 02:32. krbtgt anomalies suggest golden ticket prep. Assume full domain compromise until krbtgt reset ×2.',
        evidence: ['e24', 'e25', 'e26', 'e27'],
        created: '2025-06-10T03:12:00.000Z'
      },
      {
        id: 'th4',
        title: 'Pre-ransomware impact — backup destruction',
        confidence: 'Likely',
        body: 'VSS shadow copies deleted and wbadmin catalog wiped on BACKUP-VEEAM immediately after DCSync. Pattern matches pre-encryption staging; no ransom note yet.',
        evidence: ['e29', 'e30', 'e31'],
        created: '2025-06-10T03:15:00.000Z'
      },
      {
        id: 'th5',
        title: 'Data exfil over DNS tunnel and HTTPS beacon',
        confidence: 'Possible',
        body: '14.2 GB archive staged on FS-CORP01. C2 infra shows DNS tunnel to update-service.azureedge.net and HTTPS POSTs to /beacon. Tor exit 185.220.101.33 may be secondary channel.',
        evidence: ['e08', 'e17', 'e38', 'e39', 'e40'],
        created: '2025-06-10T03:18:00.000Z'
      },
      {
        id: 'th6',
        title: 'WSUS supply-chain persistence attempt',
        confidence: 'Ruled Out',
        body: 'Unsigned update_kb503412.exe uploaded to WSUS-SRV01 but EDR blocked client install on WORKSTATION-07. Likely failed secondary persistence — deprioritize.',
        evidence: ['e34', 'e35'],
        created: '2025-06-10T03:20:00.000Z'
      }
    ],
    selDev: null,
    selIoc: null
  };
};

GHOST.ensureDemoCase = function() {
  const index = GHOST.getIndex();
  const entry = index.cases.find(function(c) { return c.caseId === 'IR-2025-001'; });
  if (entry) {
    const state = GHOST.loadCase(entry.id);
    if (state && state.meta && state.meta.demoVersion >= DEMO_VERSION) return null;
    GHOST.saveCase(entry.id, GHOST.buildDemoCaseState());
    return entry.id;
  }
  const state = GHOST.buildDemoCaseState();
  GHOST.saveCase(DEMO_STORAGE_ID, state);
  return DEMO_STORAGE_ID;
};

GHOST.openDemoCase = function() {
  var id = GHOST.ensureDemoCase();
  if (!id) {
    var index = GHOST.getIndex();
    var entry = index.cases.find(function(c) { return c.caseId === 'IR-2025-001'; });
    if (entry) id = entry.id;
  }
  if (id) GHOST.openCase(id);
};