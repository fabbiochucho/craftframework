import type { TemplateKind } from '../../src/lib/copilot.js'

// Starter library for the Gap-to-Action Copilot. Loaded as DRAFTS by a curator (Admin → Copilot → "Load starter
// templates"); a second curator must review and approve each one before the model can ever see it.
// Rules for this file: original text only, no laws, no figures (amounts and periods are blanks the organisation
// fills in), no country-specific claims. Capacity domain ids are private content, so `domains` is left empty here and
// matching is by keyword; a curator may add the exact domain ids when reviewing.
// `gold` is the retrieval test case for the template (level 1 of evals/copilot): that gap must retrieve it first.
// Self-check: `node netlify/lib/copilot-starter-templates.test.ts`.
export interface StarterTemplate {
  title: string
  kind: TemplateKind
  keywords: string[]
  body: string
  gold: { domainName: string }
}

export const STARTER_SOURCE = 'CRAFT starter library v1 (original text drafted for CRAFT with AI assistance; reviewed by a curator before approval)'

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    title: 'Procurement committee procedure',
    kind: 'procurement',
    keywords: ['procurement', 'tender', 'purchasing', 'bids'],
    gold: { domainName: 'Procurement and purchasing' },
    body: `Purpose
To buy goods, works and services fairly, at good value, and in a way anyone can check afterwards.

Who does what
- Requester: describes what is needed and why, and confirms there is budget.
- Procurement committee: at least three people from different functions, appointed in writing by the head of the organisation. No one who requested the purchase, and no one with an interest in a bidder, sits on the committee for that purchase.
- Approver: the person authorised for the amount under the organisation's approval limits. The approver is not a committee member for that purchase.
- Receiver: someone other than the person who placed the order confirms what was delivered.

Thresholds (the board sets and reviews these each year)
- Up to [amount A]: one written quotation.
- From [amount A] to [amount B]: three written quotations compared by the committee.
- Above [amount B]: an open or invited tender with sealed bids.
Splitting a purchase to stay under a threshold is not allowed.

Steps
1. Requester completes a purchase request with a specification and the budget line.
2. Finance confirms the budget is available.
3. Quotations or bids are invited in writing with the same information and deadline for every supplier.
4. Bids are opened together by the committee and each one is entered in the bid register.
5. The committee scores the bids against criteria written down before the bids were opened, and signs the evaluation sheet.
6. Each member signs a conflict-of-interest declaration for that purchase; anyone with an interest steps out.
7. The approver approves or returns the recommendation, in writing.
8. A purchase order or contract is issued. Unsuccessful bidders are told.
9. Goods or services are checked on arrival and a goods received note is signed.
10. Payment is made only when the order, the goods received note and the invoice agree.

Exceptions
A single-source or emergency purchase needs a written reason approved one level above the normal approver, and is reported to the board at its next meeting.

Records to keep
Purchase request, invitation, bid register, all bids, signed evaluation sheet, conflict declarations, approval, purchase order or contract, goods received note, invoice and proof of payment, filed together for each purchase.`,
  },
  {
    title: 'Board charter',
    kind: 'board_charter',
    keywords: ['board', 'boards', 'trustees', 'governing body', 'oversight'],
    gold: { domainName: 'Board oversight' },
    body: `Purpose
This charter sets out what the board is for, how it works and how it holds management to account.

Role of the board
- Sets and protects the organisation's purpose and strategy.
- Approves the annual plan and budget and monitors results against them.
- Appoints, supports and appraises the head of the organisation.
- Makes sure money and assets are safeguarded, risks are managed and the organisation obeys the law and its own rules.
- Does not manage day-to-day operations; that is management's job.

Composition
- [number] members, with a mix of skills that includes finance and the organisation's field of work.
- Members serve a term of [years] and may be renewed [number] times.
- The chair is not the head of the organisation. Paid staff do not vote.
- A majority of members are independent of management and of each other (not close relatives or business partners).

Meetings
- The board meets at least [number] times a year. A quorum is [number] members.
- The agenda and papers go out at least [days] before the meeting.
- Every meeting receives a finance report comparing spending with the budget, and a report on the main risks.
- Minutes record who attended, decisions made, who will act and by when. Minutes are approved and signed at the next meeting.

Committees
The board may set up committees (for example finance and audit) with written terms of reference. Committees advise; the board decides unless it has delegated a decision in writing.

Conduct
- Members declare interests each year and at any meeting where one arises, and do not take part in that item.
- Members are not paid for serving, apart from agreed and receipted expenses.
- Board papers and discussions are confidential.

Review
The board reviews its own performance and this charter every year and records what it will change.

Records to keep
Signed minutes, attendance register, register of interests, board papers, committee terms of reference, the annual board self-review and letters of appointment.`,
  },
  {
    title: 'Petty cash procedure',
    kind: 'sop',
    keywords: ['petty cash', 'cash handling', 'cash'],
    gold: { domainName: 'Petty cash controls' },
    body: `Purpose
To pay for small, urgent items in cash without losing track of the money.

Rules
- The petty cash float is a fixed amount of [amount], set by the board or head of the organisation.
- One named custodian holds the float. The custodian does not approve payments and does not keep the accounting records.
- No single payment is above [limit]. Larger payments go through the bank.
- Petty cash is never used for salaries, loans, advances to staff or to cash personal cheques.
- Cash is kept in a locked box in a locked cabinet. Only the custodian holds the key; a sealed spare is held by [role].

Steps
1. The person needing cash completes a numbered petty cash voucher stating the amount, purpose and budget line.
2. The authorised approver signs the voucher before any cash is given.
3. The custodian pays out and the receiver signs for the cash.
4. The receiver brings back an original receipt and any change within [days]. The receipt is attached to the voucher.
5. The custodian enters every voucher in the petty cash book on the day it is paid.
6. When the float is low, the custodian adds up the vouchers and asks for a top-up equal to the amount spent. Finance checks the vouchers and receipts before the top-up is approved.
7. At any time, cash in the box plus vouchers paid must equal the fixed float.

Checks
- Someone other than the custodian counts the cash without warning at least once a month, and signs the count sheet with the custodian.
- Any shortage or surplus is reported in writing to the finance lead the same day and investigated.
- The float is counted and handed over in writing whenever the custodian changes or goes on leave.

Records to keep
Numbered vouchers with receipts attached, the petty cash book, top-up requests, signed cash count sheets and handover notes.`,
  },
  {
    title: 'Conflict of interest policy',
    kind: 'policy',
    keywords: ['conflict of interest', 'conflicts of interest', 'declaration of interest', 'related party'],
    gold: { domainName: 'Conflict of interest management' },
    body: `Purpose
To make sure decisions are taken in the interest of the organisation and the people it serves, and can be seen to be.

Who this covers
Board members, staff, volunteers, consultants and anyone who takes part in a decision for the organisation.

What a conflict of interest is
A conflict exists when a person, their close relative or a business or organisation they are connected to could gain or lose from a decision they are involved in. It includes money, jobs, contracts, gifts and close personal relationships. A conflict is not wrongdoing in itself; hiding it is.

Rules
1. Declare every year. Everyone covered completes a declaration of interests when they join and once a year after that.
2. Declare when it arises. Anyone who finds they have an interest in a matter says so as soon as they know, before the matter is discussed.
3. Step out. A person with an interest does not take part in the discussion or the decision, and leaves the room if asked. This is recorded.
4. Decide without them. The remaining decision-makers decide whether the organisation should go ahead, and why.
5. Gifts. Gifts or hospitality above [value] are refused or handed to the organisation, and all offers are entered in the gift register.
6. Recruitment and purchasing. No one takes part in hiring, supervising or buying from a close relative or a business they are connected to.
7. Related-party transactions need board approval in advance and are reported in the annual accounts.

If the policy is not followed
Failure to declare is reported to the chair (or to the vice-chair if it concerns the chair) and may lead to disciplinary action or removal.

Review
The board reviews the register of interests at least once a year and this policy every [years].

Records to keep
Signed annual declarations, the register of interests, the gift register, and minutes showing who declared an interest, who stepped out and what was decided.`,
  },
  {
    title: 'Financial approval limits and segregation of duties',
    kind: 'policy',
    keywords: ['authorisation', 'authorization', 'delegation of authority', 'approval limits', 'segregation of duties'],
    gold: { domainName: 'Financial authorisation and segregation of duties' },
    body: `Purpose
To make clear who may commit and spend the organisation's money, and to make sure no one person controls a transaction from start to finish.

Principles
- Every payment has at least two people involved: one who prepares it and one who approves it.
- No one approves a payment to themselves, to a close relative or for their own expenses.
- The person who approves spending does not record it in the accounts or reconcile the bank.
- Approval is given in writing before money is committed, not afterwards.

Approval limits (set by the board and reviewed every year)
- Up to [amount A]: budget holder.
- From [amount A] to [amount B]: budget holder and finance lead.
- From [amount B] to [amount C]: head of the organisation.
- Above [amount C], or anything outside the approved budget: the board or its finance committee.
Limits apply to the whole commitment, not to each instalment.

Bank and mobile money
- Every bank payment needs two signatories or two electronic approvers from the list approved by the board.
- Signatories never sign blank cheques or share passwords or tokens.
- The list of signatories is updated with the bank on the day someone leaves or changes role.

Who does what
- Budget holder: confirms the spending is needed and within budget.
- Finance officer: checks the supporting documents and prepares the payment.
- Approver: approves according to the limits above.
- Finance lead: reviews the monthly accounts and reconciliations.

Small teams
Where there are too few staff to separate every duty, a board member or the head of the organisation reviews and signs the bank statement, the reconciliation and the payment list every month.

When someone is away
Authority is delegated in writing, for a stated period, to a named person, and never to the person who prepares the payment.

Records to keep
The board-approved table of limits, the signatory list, written delegations, payment vouchers showing preparer and approver, and the monthly reviewed payment list.`,
  },
  {
    title: 'Bank reconciliation procedure',
    kind: 'sop',
    keywords: ['bank reconciliation', 'reconciliation', 'bank account'],
    gold: { domainName: 'Bank reconciliation' },
    body: `Purpose
To confirm every month that the organisation's own records of its money agree with the bank's, and to find errors or misuse quickly.

Rules
- Every bank and mobile money account is reconciled every month, within [days] of the month end.
- The person who prepares the reconciliation does not approve payments or sign on the account.
- A second person reviews and signs each reconciliation.

Steps
1. Get the bank statement for the full month directly from the bank or the online banking system.
2. Tick each amount in the cashbook against the statement, and each amount on the statement against the cashbook.
3. List what is in the cashbook but not yet on the statement (for example cheques not yet presented and deposits not yet credited).
4. List what is on the statement but not in the cashbook (for example bank charges, interest and direct transfers) and enter these in the cashbook with supporting documents.
5. Prepare the reconciliation statement: balance per bank, plus and minus the items in step 3, equals balance per cashbook.
6. Investigate anything that cannot be explained, anything older than [months] and any payment without supporting documents.
7. The preparer signs and dates the reconciliation. The reviewer checks it against the statement and the cashbook, asks about old or unusual items, and signs and dates it.
8. Unresolved items are reported to the finance lead with a plan and a date to clear them.

Warning signs to report at once
Payments that no one recognises, changed payee details, payments just under an approval limit, missing cheque numbers, or a statement that looks altered.

Records to keep
The bank statement, the signed reconciliation, the list of outstanding items with explanations, and the journal for bank charges and other adjustments, filed together for each account and month.`,
  },
  {
    title: 'Fixed asset register procedure',
    kind: 'sop',
    keywords: ['asset', 'assets', 'equipment', 'inventory'],
    gold: { domainName: 'Asset management' },
    body: `Purpose
To know what the organisation owns, where it is, who is responsible for it and what condition it is in.

What counts as a fixed asset
Any item bought or donated that is expected to last more than one year and is worth more than [amount]. Smaller items that are easily lost, such as phones and laptops, are also registered.

The register
For each asset the register records: a unique tag number, description and serial number, date and cost of purchase, who paid (which funder or own funds), location, the person responsible, condition, and the date and method of disposal.

Steps
1. On delivery, the receiver checks the item against the order and signs the goods received note.
2. Within [days], the asset is tagged with its number and entered in the register by someone who did not buy it.
3. The person who will use the asset signs to accept responsibility for it. This is updated whenever the asset moves or changes hands.
4. Assets taken off the premises are signed out and signed back in.
5. Loss, theft or damage is reported in writing within [days], and to the police where required. The register is updated.

Physical check
At least once a year, two people, one of whom does not keep the register, check every asset against the register. They record what is missing, what was found but not registered, and the condition of each item. The finance lead reviews and signs the report and the differences are investigated.

Disposal
Assets are sold, donated or scrapped only with written approval from [role], following any funder conditions. The method, the price and the buyer are recorded. Staff involved in the decision do not buy the asset.

Insurance and maintenance
Vehicles and high-value items are insured where insurance is available, and serviced according to a schedule.

Records to keep
The asset register, goods received notes, signed custody forms, sign-out sheets, the annual physical check report, loss reports and disposal approvals.`,
  },
  {
    title: 'Anti-fraud and whistleblowing policy',
    kind: 'policy',
    keywords: ['fraud', 'whistleblowing', 'whistleblower', 'whistleblowers', 'corruption', 'bribery'],
    gold: { domainName: 'Fraud prevention and whistleblowing' },
    body: `Purpose
The organisation does not tolerate fraud, bribery or corruption. This policy explains how concerns are raised, how they are handled and how people who raise them are protected.

What this covers
Theft or misuse of money or assets, false claims or records, bribes and kickbacks, favouring suppliers or candidates, and hiding any of these. It applies to board members, staff, volunteers, consultants, suppliers and partners.

Everyone's duties
- Act honestly and follow the financial procedures.
- Never offer, give, ask for or accept a bribe.
- Report a concern as soon as it arises. You do not need proof, only an honest reason to be concerned.

How to raise a concern
- Tell your line manager, or
- Tell the designated officer: [role and contact], or
- If it concerns senior management, tell the board chair or the chair of the audit committee: [contact].
Concerns may be raised in writing or in person, and may be anonymous. Funders' own reporting lines may also be used.

Protection
- The identity of the person raising a concern is kept confidential as far as the law allows.
- No one is punished, dismissed or treated badly for raising a concern honestly, even if it turns out to be mistaken.
- Retaliating against someone who raised a concern is a disciplinary offence.
- Knowingly making a false report is also a disciplinary offence.

What happens next
1. The concern is logged in the confidential concerns register within [days].
2. The designated officer decides who will look into it; no one implicated takes part.
3. Records and assets are secured.
4. The findings and the action taken are reported to the board. The person who raised the concern is told the outcome where possible.
5. Losses are recovered where possible, funders are informed as their agreements require, and crimes are reported to the authorities.
6. Controls are changed to stop it happening again.

Awareness
All staff and board members are briefed on this policy when they join and every year, and sign that they have read it.

Records to keep
The concerns register, investigation reports, board reports on cases, signed acknowledgements and the annual briefing attendance list.`,
  },
  {
    title: 'Recruitment and selection procedure',
    kind: 'sop',
    keywords: ['recruitment', 'hiring', 'selection of staff', 'staffing'],
    gold: { domainName: 'Staff recruitment' },
    body: `Purpose
To appoint the best person for each job through a process that is fair, open and can be checked afterwards.

Principles
- Appointments are made on merit against written requirements.
- No one is treated unfairly because of sex, age, disability, ethnicity, religion, health status or any other ground unrelated to the job.
- No one takes part in recruiting a relative or close associate.

Steps
1. Approval to recruit. The hiring manager confirms the post is in the approved budget and structure and gets written approval from [role].
2. Job description. It states the duties, the skills and experience required, who the post reports to and the grade.
3. Advertising. The post is advertised for at least [days] where suitable candidates are likely to see it. Internal candidates may apply.
4. Selection panel. At least three people, including someone from outside the hiring team, and with both women and men where possible. Each member declares any connection to a candidate and steps out if there is one.
5. Shortlisting. The panel scores every application against the written requirements and signs the shortlist.
6. Assessment. All shortlisted candidates get the same interview questions and any test. Each panel member scores independently before the panel discusses.
7. Decision. The panel records the scores and its recommendation. [role] approves the appointment.
8. Checks before an offer is confirmed: at least two references including the last employer, proof of qualifications and identity, and any safeguarding check required for the role.
9. Offer. A written contract states the job, pay, start date, probation period and notice period. Both parties sign before work starts.
10. Induction. The new member of staff is briefed on the organisation's policies, including the code of conduct, and signs to confirm.

Probation
Performance is reviewed in writing before the end of probation and the appointment is confirmed, extended or ended.

Records to keep
The approval to recruit, job description, advertisement, applications, conflict declarations, signed shortlist and score sheets, the panel's recommendation, references and checks, the signed contract and the induction checklist. Records of unsuccessful candidates are kept for [months] and then destroyed.`,
  },
  {
    title: 'Safeguarding policy',
    kind: 'policy',
    keywords: ['safeguarding', 'protection from sexual exploitation', 'child protection', 'vulnerable'],
    gold: { domainName: 'Safeguarding' },
    body: `Purpose
Everyone who comes into contact with the organisation has the right to be safe from harm, abuse and exploitation. This policy sets out how the organisation prevents harm and responds when a concern is raised.

Who this covers
Board members, staff, volunteers, consultants, partners and visitors, at work and outside it.

Standards of behaviour
People covered by this policy must never:
- sexually exploit or abuse anyone, or exchange money, jobs, goods or services for sex;
- engage in any sexual activity with a child (anyone under 18);
- hit, humiliate, threaten or neglect a child or an adult at risk;
- use their position to pressure or take advantage of the people the organisation serves;
- take or share images of children or adults at risk without informed consent.

Prevention
- Safer recruitment: references and background checks appropriate to the role, and safeguarding questions at interview.
- Everyone signs the code of conduct and is briefed on safeguarding when they join and every year.
- Activities are planned to reduce risk, for example by avoiding one adult being alone with a child.
- Communities and participants are told what behaviour to expect and how to complain.
- Agreements with partners and suppliers include these standards.

Reporting
- Anyone with a concern reports it within 24 hours to the safeguarding focal person: [name and contact], or to [alternative contact] if the concern involves the focal person.
- You do not need proof. Do not investigate yourself.
- Community members can report through [channels that are safe and accessible locally].

Response
1. The safety and wishes of the person affected come first. They are offered support such as medical care and counselling.
2. The concern is recorded in the confidential safeguarding register.
3. The focal person and the head of the organisation decide the next steps. No one implicated takes part.
4. Possible crimes are referred to the authorities where it is safe to do so and in the survivor's best interest.
5. Funders are informed as their agreements require.
6. Information is shared only with those who need to know.

Records to keep
Signed codes of conduct, briefing attendance, recruitment checks, the confidential safeguarding register, case notes held securely, and the board's annual safeguarding report.`,
  },
  {
    title: 'Risk register procedure',
    kind: 'sop',
    keywords: ['risk management', 'risk register', 'risk', 'risks'],
    gold: { domainName: 'Risk management' },
    body: `Purpose
To identify what could stop the organisation achieving its aims, decide what to do about it, and check that it is done.

Who does what
- The board owns the organisation's approach to risk and reviews the main risks at least [number] times a year.
- The head of the organisation makes sure the register is kept up to date.
- Each risk has one named owner who is responsible for the actions.

The risk register
For each risk the register records: a short description (what could happen and what it would cause), the category (for example financial, operational, people, safeguarding, legal, reputation, security), how likely it is, how serious the effect would be, the controls already in place, the further action needed, the owner and the date due.

Steps
1. Identify. Once a year, and when starting any new project, managers and staff list the risks together. Include risks raised by audits, incidents and complaints.
2. Rate. Score how likely each risk is and how serious its effect would be, each on a scale of 1 to 5. Multiply the two to rank the risks.
3. Decide. For each risk choose to reduce it, avoid it, share it (for example through insurance) or accept it. Accepting a high risk needs board approval.
4. Act. Write down the action, the owner and the date.
5. Review. Management reviews the register every [months]: are the actions done, has anything changed, are there new risks?
6. Report. The highest risks, overdue actions and any incidents go to the board at each meeting.
7. Learn. After an incident or near miss, the register is updated with what was learned.

Records to keep
The dated risk register and its earlier versions, minutes of management and board reviews, incident reports and evidence that actions were completed.`,
  },
  {
    title: 'Records management and retention procedure',
    kind: 'sop',
    keywords: ['records management', 'record keeping', 'document retention', 'filing', 'archiving'],
    gold: { domainName: 'Record keeping and filing' },
    body: `Purpose
To make sure the organisation can find, trust and protect its records for as long as they are needed, and disposes of them safely afterwards.

Principles
- Records belong to the organisation, not to the person who created them.
- Every transaction can be traced from the accounts to the original document and back.
- Personal information is kept secure and shared only with those who need it.

Filing
- Each type of record has one agreed place, paper or electronic, and one person responsible for it.
- Files follow a standard naming and numbering system: [system].
- Financial documents are filed by month and voucher number, with all supporting documents attached.
- Project files hold the agreement, budget, reports, correspondence with the funder and approvals.
- Staff files are kept locked, with access limited to [roles].

Electronic records
- Records are stored on the organisation's own shared system, not only on personal devices or accounts.
- Access is by individual login. Access is removed on the day someone leaves.
- Data is backed up every [period] to a second location, and a restore is tested every [months].

How long records are kept
- The organisation keeps a retention schedule listing each type of record, how long it is kept and why.
- Periods are set to meet the law and funder agreements, whichever is longer: [periods to be confirmed by the organisation].
- Records needed for an audit, investigation or dispute are never destroyed while it is open.

Disposal
- Records past their retention period are destroyed with written approval from [role].
- Paper with personal or financial information is shredded; electronic records are permanently deleted.
- A disposal log records what was destroyed, when, how and who approved it.

Handover
When someone leaves or changes role, they hand over their files and passwords for the organisation's systems in writing.

Records to keep
The filing index, the retention schedule, backup and restore test logs, access lists, the disposal log and handover notes.`,
  },
  {
    title: 'Budget preparation and monitoring procedure',
    kind: 'sop',
    keywords: ['budget', 'budgets', 'budgeting', 'budgetary', 'variance'],
    gold: { domainName: 'Budgeting and budget monitoring' },
    body: `Purpose
To plan how the organisation's money will be used to deliver its work, and to check every month that spending follows the plan.

Preparing the budget
1. Timetable. Finance issues a budget timetable [months] before the new financial year.
2. Plans first. Each team sets out the activities it will carry out; the budget is built from those activities, not from last year's figures.
3. Cost it. Every line shows how the amount was worked out (quantity, unit cost, number of months). Shared costs such as rent and support staff are divided between projects using a written method.
4. Income. Only confirmed or highly likely income is included, and each is labelled.
5. Bring it together. Finance combines the team budgets into one organisation budget showing each funder and unrestricted funds, with a cash flow forecast by month.
6. Review. Management checks that the budget is realistic and that core costs are covered.
7. Approval. The board approves the budget before the financial year starts.

Monitoring
1. Each budget line has a named budget holder.
2. Within [days] of each month end, finance gives every budget holder a report comparing actual spending with the budget, for the month and the year to date.
3. Budget holders explain in writing any difference greater than [percentage] or [amount], and say what they will do about it.
4. Management reviews the reports every month. The board or its finance committee reviews them at least every quarter.
5. The forecast to the end of the year is updated at least every [months].

Changes
- Moving money between budget lines needs approval according to the approval limits, and according to the funder's rules where they apply.
- Spending not in the budget needs approval before the money is committed.

Records to keep
The budget timetable, activity plans and workings, the board-approved budget and minute, monthly budget-versus-actual reports with written explanations, approvals for changes and minutes of management and board reviews.`,
  },
  {
    title: 'Environmental management policy',
    kind: 'policy',
    keywords: ['environmental management', 'environment', 'environmental', 'waste', 'energy', 'pollution'],
    gold: { domainName: 'Environmental management' },
    body: `Purpose
To use energy, water and materials carefully, dispose of waste lawfully, and prevent pollution from our work.

Scope
All sites, vehicles, staff and contractors of [organisation].

Our commitments
- We know the environmental rules, permits and standards that apply to each site, and we keep them current.
- We measure electricity, fuel, water and waste every month and set targets to reduce them.
- We separate waste where it is produced, store hazardous waste apart, and hand all waste to a lawful handler.
- We keep wastewater, oil and chemicals out of drains, streams and neighbouring land.
- We consider the environment before we buy equipment, open a site or change a process.
- We tell neighbours in advance about changes that may affect them and answer their complaints.

Who does what
- The head of the organisation is accountable for this policy and provides the resources.
- [Role] leads on environmental matters, keeps the records and reports progress every [months].
- Site and operations leads carry out the controls and report incidents.
- Everyone follows the site rules and reports spills, leaks and waste problems.

How we work
1. List the environmental rules and permits that apply, with renewal dates, and check the list every [months].
2. Record monthly figures for electricity, fuel, water and waste.
3. Each year, choose the largest causes of waste and cost and agree actions, owners and dates.
4. Record every spill, leak or complaint, what was done and when it was closed.
5. Review results with management every [months] and report to the board or owner once a year.

Review
This policy is reviewed every [months], and sooner after an incident or a change in operations.

Records to keep
The list of rules and permits with renewal dates, monthly figures for electricity, fuel, water and waste, waste handler contracts and receipts, the incident and complaints log, the yearly action plan, and review notes.`,
  },
  {
    title: 'Worker health and safety policy',
    kind: 'policy',
    keywords: ['health and safety', 'occupational health', 'workplace safety', 'injury', 'injuries', 'accident'],
    gold: { domainName: 'Occupational health and safety' },
    body: `Purpose
To make sure nobody is injured or made ill by working for [organisation].

Scope
All employees, casual workers, volunteers, contractors and visitors, at every site and while travelling for work.

Our commitments
- We identify the hazards in each job and site and reduce the risks before work starts.
- We provide the protective equipment each job needs, free of charge, and require its use.
- We train every worker in their job and its hazards before they start, and again at least every [months].
- We report, record and investigate every injury, illness and near miss.
- Workers may stop work they believe is dangerous, without penalty.
- We consult workers on safety and act on what they tell us.

Who does what
- The head of the organisation is accountable for safety.
- [Role] is the safety lead: keeps the hazard list, arranges training, inspects the workplace and keeps the records.
- Supervisors brief their teams, check equipment and enforce the rules.
- Workers follow the rules, use the equipment provided and report hazards at once.

How we work
1. Keep a list of hazards for each site and job, with the control for each. Review it every [months] and after any incident.
2. Hold a short safety briefing every [period].
3. Inspect each workplace every [period] using a checklist; record what was found and when it was fixed.
4. Keep first-aid supplies and emergency contacts at each site and practise the emergency procedure every [months].
5. Investigate every injury and serious near miss within [days], find the cause and put it right.
6. Apply the same rules to contractors and check that they follow them.

Review
Management reviews injuries, near misses, inspection results and training coverage every [months].

Records to keep
The hazard list and controls, records of protective equipment issued, training and briefing attendance, inspection checklists, the injury and near-miss log, investigation reports, and review notes.`,
  },
  {
    title: 'Complaints and grievance procedure',
    kind: 'sop',
    keywords: ['complaints', 'complaint', 'grievance', 'grievances', 'feedback from communities'],
    gold: { domainName: 'Complaints and grievances' },
    body: `Purpose
To give workers, customers, suppliers and neighbours a safe way to raise a concern, and a fair answer.

Principles
- Raising a concern costs nothing and never leads to punishment.
- A person may complain without giving their name.
- Details are shared only with those who need them to resolve the matter.
- A person who is unhappy with the answer may appeal.
- Nothing here limits anyone's right to go to a regulator or a court.

How to raise a concern
Through any of: [named person], [telephone or message number], [suggestion box location], or a supervisor. The channels are displayed where workers and visitors can see them, in the languages they use.

What happens next
1. Receive. Whoever receives a complaint records it in the register the same day.
2. Acknowledge. The person is told within [days] that it has been received and who is handling it.
3. Sort. Urgent matters involving danger, abuse or a possible crime go at once to the head of the organisation and, where required, to the authorities.
4. Look into it. Someone not involved in the matter gathers the facts and hears both sides.
5. Answer. The person receives a clear answer and, where the complaint is upheld, what will be done and by when, within [days].
6. Appeal. If unhappy, the person may ask [role or committee] to review the answer.
7. Close. The case is closed when the agreed action is done and, where possible, the person confirms it.

Learning
[Role] reports the number, type and time taken to resolve complaints to management every [months], without naming complainants, and proposes changes where the same problem recurs.

Records to keep
The complaints register (date, channel, issue, who handled it, answer, dates of acknowledgement and closure), investigation notes, appeal decisions, the periodic summary to management, and evidence of changes made.`,
  },
  {
    title: 'Supplier code of conduct',
    kind: 'policy',
    keywords: ['supplier code', 'supplier conduct', 'suppliers', 'supply chain', 'contractors'],
    gold: { domainName: 'Supplier conduct' },
    body: `Purpose
To set out what [organisation] expects of the businesses that supply it, so that our purchases do not cause harm.

Who it applies to
Every supplier and contractor, and the sub-suppliers they use for our work.

What we expect
Lawful business
- Hold the registrations, licences and permits your business needs, and pay taxes due.
- Offer no bribe, gift or favour to win or keep our business, and declare any connection with our staff.

Fair treatment of workers
- Use no child labour and no forced labour.
- Pay at least the legal minimum, on time, with written terms.
- Provide a safe workplace and the protective equipment the work needs.
- Allow no harassment, abuse or discrimination.

Care for the environment
- Meet the environmental rules that apply to you.
- Dispose of waste lawfully and prevent pollution.
- Tell us where materials come from when we ask, and do not supply materials taken unlawfully or from protected areas.

Quality and honesty
- Supply what was agreed and tell us promptly about problems.
- Keep records that show the above and let us check them.

How we apply it
1. New suppliers above [amount] sign this code before the first order.
2. We rank suppliers by risk and ask higher-risk suppliers for evidence.
3. Where a supplier falls short, we agree an improvement plan with dates.
4. We end the relationship for a serious breach, or where a supplier will not improve.
5. Suppliers and their workers may raise concerns through our complaints procedure.

Review
This code is reviewed every [months].

Records to keep
Signed codes, the supplier risk list, evidence received from suppliers, checks carried out, improvement plans and their outcome, and any decision to suspend or end a supplier.`,
  },
  {
    title: 'Nature and biodiversity policy',
    kind: 'policy',
    keywords: ['biodiversity', 'nature', 'habitat', 'ecosystem', 'wildlife'],
    gold: { domainName: 'Biodiversity and nature' },
    body: `Purpose
To understand how [organisation] depends on and affects nature, to prevent harm, and to report honestly on results.

Scope
Our sites, our supply chain and, where we lend or invest, the activities we finance. Exclusions: [list, with reasons].

Our commitments
- We meet every law, permit and contract term on nature that applies to us.
- We know where our sites and main supply sources are, and whether they are in or near protected areas, important habitats or places where water is scarce.
- We avoid harm first. Where harm cannot be avoided we reduce it, then restore what was affected. We consider an offset only for what remains, never for harm that is unlawful or could have been avoided.
- We do not convert natural forest, wetland, mangrove or savanna, and we do not buy from suppliers who do so after [cut-off date].
- We respect the access, livelihoods and cultural values of people who depend on the same land, water and living resources, and we share benefits fairly.
- We make no public claim about nature that we cannot support with a baseline, a measure and evidence.

Who does what
- The board or owner approves this policy, the risk appetite and the targets.
- [Executive role] is accountable for carrying it out.
- [Role] leads the assessment, the plan and the reporting.
- Site, buying and lending teams apply the controls in their own decisions.

How we work
1. Screen every site and main supply source and record the result as needing specialist study, targeted assessment or routine management.
2. Stop and obtain specialist advice and a senior decision where a protected area, critical habitat, threatened species or a community's access to resources may be affected.
3. Name our top pressures on nature and the natural services we rely on, with an owner for each.
4. Set targets for named places with a baseline and a date, and cost the plan to reach them.
5. Track at least [number] indicators, record every incident and complaint, and review results every year.
6. Report progress, shortfalls and limitations together.

Review
This policy is reviewed every [months] and after any significant incident or change in operations.

Records to keep
The legal and permit list, the site and supplier screening register, specialist reports and decision records, the list of pressures and dependencies with owners, targets and the costed plan, indicator data, the incident and complaints log, the register of public claims with their evidence, and the yearly review.`,
  },
]
