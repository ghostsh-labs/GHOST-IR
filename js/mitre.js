window.GHOST = window.GHOST || {};
GHOST.MITRE_TECHS = [
  {id:'T1059.001',name:'PowerShell',tactic:'Execution'},
  {id:'T1059.003',name:'Windows Command Shell',tactic:'Execution'},
  {id:'T1053.005',name:'Scheduled Task',tactic:'Persistence'},
  {id:'T1547.001',name:'Registry Run Keys',tactic:'Persistence'},
  {id:'T1078',name:'Valid Accounts',tactic:'Defense Evasion'},
  {id:'T1112',name:'Modify Registry',tactic:'Defense Evasion'},
  {id:'T1562.001',name:'Disable Security Tools',tactic:'Defense Evasion'},
  {id:'T1070.004',name:'File Deletion',tactic:'Defense Evasion'},
  {id:'T1003.001',name:'LSASS Memory',tactic:'Credential Access'},
  {id:'T1003.006',name:'DCSync',tactic:'Credential Access'},
  {id:'T1110',name:'Brute Force',tactic:'Credential Access'},
  {id:'T1558.003',name:'Kerberoasting',tactic:'Credential Access'},
  {id:'T1083',name:'File & Dir Discovery',tactic:'Discovery'},
  {id:'T1018',name:'Remote System Discovery',tactic:'Discovery'},
  {id:'T1057',name:'Process Discovery',tactic:'Discovery'},
  {id:'T1021.001',name:'Remote Desktop Protocol',tactic:'Lateral Movement'},
  {id:'T1021.002',name:'SMB / Windows Admin Shares',tactic:'Lateral Movement'},
  {id:'T1550.002',name:'Pass the Hash',tactic:'Lateral Movement'},
  {id:'T1041',name:'Exfil Over C2 Channel',tactic:'Exfiltration'},
  {id:'T1048',name:'Exfil Over Alt Protocol',tactic:'Exfiltration'},
  {id:'T1071.001',name:'Web Protocols C2',tactic:'C2'},
  {id:'T1071.004',name:'DNS C2',tactic:'C2'},
  {id:'T1095',name:'Non-App Layer Protocol',tactic:'C2'},
  {id:'T1219',name:'Remote Access Software',tactic:'C2'},
  {id:'T1486',name:'Data Encrypted for Impact',tactic:'Impact'},
  {id:'T1490',name:'Inhibit System Recovery',tactic:'Impact'},
  {id:'T1489',name:'Service Stop',tactic:'Impact'},
  {id:'T1566.001',name:'Spearphishing Attachment',tactic:'Initial Access'},
  {id:'T1566.002',name:'Spearphishing Link',tactic:'Initial Access'},
  {id:'T1190',name:'Exploit Public-Facing App',tactic:'Initial Access'},
  {id:'T1133',name:'External Remote Services',tactic:'Initial Access'},
  {id:'T1105',name:'Ingress Tool Transfer',tactic:'C2'},
  {id:'T1036.005',name:'Match Legit Name/Location',tactic:'Defense Evasion'},
  {id:'T1055',name:'Process Injection',tactic:'Defense Evasion'},
  {id:'T1027',name:'Obfuscated Files',tactic:'Defense Evasion'},
];

GHOST.MITRE_KEYWORDS = [
  {kw:/dcsync|drsuapi/i, tech:['T1003.006']},
  {kw:/vssadmin|shadow.?copy|vss deletion/i, tech:['T1490']},
  {kw:/quick.?assist|remote.?access|anydesk|teamviewer/i, tech:['T1219']},
  {kw:/dns.?tunnel|fake.?dns/i, tech:['T1071.004']},
  {kw:/powershell|pwsh/i, tech:['T1059.001']},
  {kw:/cmd\.exe|command.?shell/i, tech:['T1059.003']},
  {kw:/lsass|mimikatz|sekurlsa/i, tech:['T1003.001']},
  {kw:/rdp|remote.?desktop|3389/i, tech:['T1021.001']},
  {kw:/psexec|wmiexec|smb/i, tech:['T1021.002']},
  {kw:/pass.?the.?hash|pth/i, tech:['T1550.002']},
  {kw:/ransom|encrypt/i, tech:['T1486']},
  {kw:/scheduled.?task|schtasks/i, tech:['T1053.005']},
  {kw:/registry.?run|run key/i, tech:['T1547.001']},
  {kw:/phish|spearphish/i, tech:['T1566.001']},
];

GHOST.suggestMitre = function(text) {
  const found = new Set();
  GHOST.MITRE_KEYWORDS.forEach(function(rule) {
    if (rule.kw.test(text)) rule.tech.forEach(function(t) { found.add(t); });
  });
  return [...found];
};