# Pilot scripts by role

These are end-to-end sessions for pilot users, one per role. Each takes about 45–60 minutes. Run them on the staging stack with non-production data. Every session is done by someone who did not build the feature.

Record each failure in the item's checklist in `ENGINES.md`, `WORKFLOWS.md` or `STUDIOS.md`, with the ID shown in brackets.

Before you start:
- create two companies, A and B, each with one administrator;
- in company A, add a manager, a creator, a reviewer and a viewer;
- the creator and the reviewer must be different people.

## 1. Administrator (company A)
1. **Company setup.** Complete company setup, then ask the second administrator to approve it (WF44).
2. **Brand voice.** Set the brand voice and have it approved (WF50).
3. **Users and roles.** Invite the manager, creator, reviewer and viewer, and give each the matching role. Confirm the viewer cannot open Settings or Users (WF22).
4. **Settings conflict.** Change one setting in two browser windows. The second save must be refused (S12).
5. **Workflow Studio.** Build a workflow on the canvas with: Start → Internal action (create a task) → Wait 1 minute → Approval with two acceptance criteria → End. Compile it and propose the release (S09, WF29, E24).
6. **Release approval.** Ask the second administrator to approve and activate the release, then start a run.
7. **Pause and move.** Pause the run, then move it to a new release. Review steps run again; the finished internal action is not repeated (WF29, WF83).
8. **Audit and isolation.** Export the audit trail and check that every action above appears. Confirm company B's administrator sees none of company A's records.

## 2. Manager
1. **Daily brief.** Open Home: the daily brief loads. In Inbox, choose a delivery hour for your personal brief (WF42).
2. **Plan and budget.** Create a plan with a budget line. Propose an exchange rate and have the administrator approve it (E38).
3. **Work.** Create a recurring task rule and confirm the first occurrence appears (E37).
4. **Overdue gate.** Let a workflow review step pass its deadline and confirm you are notified (WF29).
5. **Dashboards.** Open Dashboards and Reports and schedule a report (WF75).
6. **Shared conversation.** Start a conversation with an agent profile and add the creator as a member and the viewer as a viewer. The viewer cannot post (WF79).

## 3. Creator
1. **Image.** Upload an image and record its rights, attached to Instagram in your territory (E43).
2. **Motion Studio storyboard.** Build a storyboard with a title, a 3D product turn using the image, a big number and an end card. Add captions and an Arabic version (E42, E12).
3. **Proof render.** Run Check and fix any issues, then render a proof. Confirm:
   - it plays;
   - it carries the PROOF watermark;
   - the Arabic version reads right to left;
   - the subtitles download.
4. **Submit and self-approval.** Submit the storyboard, then try to approve it yourself. That must be refused.
5. **Collateral.** Create a collateral leaflet with Arabic text that includes a product name and numbers. Export a proof PDF and check that the text is in the right order (E41).
6. **Template image slot.** Reuse an approved template with an image slot and choose your image (WF82).

## 4. Reviewer
1. **Motion approval.** Approve the creator's storyboard, then render the final video. It becomes a new asset version that needs approval (E42, E11).
2. **Workflow gate.** Decide a workflow approval gate. Approval is refused until every acceptance criterion is ticked (WF80).
3. **Withdrawal and recall.** Withdraw a regulated material and confirm its field stock is flagged for recall (WF45).
4. **Knowledge conflict.** Propose a resolution, and have a second reviewer decide it. Confirm the replaced source is no longer offered to agents (WF84).
5. **Rights expiry.** Let a right expire and wait for the scheduled pass. Confirm that publishing, final exports and final videos using that asset are refused (E43, E13).

## 5. Viewer
1. **View only.** Open every tab you can see. Nothing offers edit buttons, and none of the edit actions succeed through the API (refused, not only hidden).
2. **Where-used.** Open the where-used view of an asset and confirm it lists every place the asset is used.

## Close the pilot
- Tick each item's checklist and attach the evidence.
- List any defect, with its ID, in the pilot report.
- Only accepted items may be considered for COMPLETE. See the rule in `SUMMARY.md`.

## Round 2 additions

**Reviewer:**
- Put a regulated material in review and add one must-fix comment and one suggestion. Approving is refused.
- The creator revises the material and marks the comment fixed; you approve.
- Record a regulator filing, mark it queried with a past deadline, and confirm the overdue alert (E40).

**Reviewer, workflow gate:**
- Mark one acceptance criterion as unsure. You can no longer approve the gate.
- A second reviewer approves it and writes how the doubt was resolved (WF80).

**Administrator, error handling:**
- Add an "On failure" step to a review gate, and an "Undo" step to an internal action.
- Reject the gate. The handler runs, and the task the action created is cancelled (E24).

**Administrator, brain runs:**
- Pause and resume a pending brain run.
- Ask to skip a step; a second supervisor approves (WF83).

**Manager, calendar:**
- Load the editorial calendar with two posts too close together, then choose "Propose moves for all conflicts".
- The move takes effect only after another reviewer approves (E07, E08).

**Manager, strategy:**
- Write a campaign strategy. Submitting an over-budget plan is refused.
- Fix it; someone else approves (E06).

**Creator:**
- Raise a request from a PDF brief and an image. Check that the fields are filled with their source lines and the image colours are shown (E32).
- Drag steps on the Workflow Studio canvas and save; the compiled digest does not change (S09).
- Assemble a team from a conversation (WF28).

## Rounds 8 and 9 additions
All of these are simulated: no posting, sending, spend or third-party calls. Each step needs a second user wherever an approval applies.

**Administrator:**
- Raise an internal request with a requested-by date and a due date; a due date before the requested-by date is refused. Filter Work by date window (R9c).
- Open a knowledge source with two revisions. The current revision is labelled, and the superseded one is read-only (E01).

**Manager, events and press:**
- Record earned media against an event and submit it. A second manager approves; the author's own approval is refused (E36, WF39).
- Open the market-watch report and check that every figure says where it comes from and that synthetic sources are labelled (WF44).

**Manager, reporting:**
- Define a ratio KPI (approvals decided ÷ events completed). With no completed events it reads "No data", never zero (WF75).
- Build a report template from a catalogued report, submit it; a second person approves; run it and schedule it. Retiring the template stops the scheduled delivery (WF75, WF21).
- Arrange a dashboard: order and size the catalogued widgets and save; a stale version is refused (R9d).

**Creator:**
- Assemble a parallel team run. If one branch fails, the other branch's result is kept, and the run asks for a supervisor (WF28).
- Create an education journey for email, submit it; a second user approves. Delivery stays simulated (R9a, WF68).
- Export a knowledge pack as Markdown, CSV and HTML; the files are identical on a second export (R9b).

**Reviewer:**
- Try to release a skill change without a passed quality benchmark: it is refused. Run the evaluation, then approve as someone other than the proposer (E23).
