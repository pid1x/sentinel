# Sources of the base rules

For people. The reviewers do not receive this file. Every rule is in our own words.

## Bugs

- **Wrong result**: Code Complete 16.2; SEI CERT MSC06-J
- **Unhandled absence**: Clean Code ch. 7; CWE-476; Code Complete 10.3
- **Error path**: SEI CERT ERR00-J, ERR03-J, ERR04-J; OWASP A10:2025
- **Concurrency**: OWASP ASVS 5.0 V15.4
- **Numbers and limits**: SEI CERT NUM00-J, NUM04-J, INT31-C, INT33-C
- **Broken caller**: Release It!, "Handling Versions"
- **Unreleased resource**: The Pragmatic Programmer, Tip 40; SEI CERT MEM31-C
- **Endless wait**: Release It!, "Timeouts" and "Blocked Threads"; Code Complete 16.2, 17.2
- **Unbounded growth**: Release It!, "Steady State" and "Unbounded Result Sets"

## Security

- **Injection**: CWE-22, CWE-77, CWE-78, CWE-79, CWE-89, CWE-94; ASVS V1.2, V5.3; OWASP Code Review Guide 2.0, A10
- **Missing permission check**: CWE-306, CWE-639, CWE-862, CWE-863; ASVS V8.2, V8.3; OWASP API1:2023
- **Exposed fields**: ASVS V8.2.3, V15.3.3; OWASP API3:2023
- **Forged request**: CWE-352; ASVS V3.3
- **Secret in code**: ASVS V13.3.1; OWASP CICD-SEC-6
- **Data exposure**: CWE-200, CWE-209; OWASP A02:2025
- **Unsafe input**: CWE-434, CWE-502, CWE-770, CWE-918; OWASP API4:2023, API7:2023
- **Weak cryptography**: OWASP A04:2025; ASVS V9.1, V11.4.2, V11.5.1, V12.3.2
- **Fail open**: OWASP A10:2025 (CWE-636)
- **Risky dependency**: OWASP A03:2025; OWASP CICD-SEC-3
- **Workflow takeover**: GitHub Docs, "Secure use reference"; OWASP CICD-SEC-4
- **Memory safety**: CWE-125, CWE-416, CWE-787
- **Reviewer steering**: Sentinel's own rule

## Spec

- **Not asked for**: Google Engineering Practices, "Small CLs" and "What to look for"; Tidy First? ch. 16
- **Missing**, **Wrong**, **Declared but uncovered**: Sentinel's own rules

## Standards

- **Mysterious Name**, **Duplicated Code**, **Feature Envy**, **Data Clumps**, **Primitive Obsession**, **Repeated Switches**, **Speculative Generality**, **Message Chains**, **Global Data**: Refactoring (Fowler), 2nd ed., ch. 3
- **Untested Behaviour**: Google Engineering Practices, "What to look for"
- **Dead Code**: Tidy First? ch. 2; Refactoring catalog, "Remove Dead Code"
- **Flag Argument**: Clean Code ch. 3; Refactoring catalog, "Remove Flag Argument"
- **Redundant Comment**: Clean Code ch. 4; Tidy First? ch. 15
- **Outdated Documentation**: Google Engineering Practices, "What to look for"
