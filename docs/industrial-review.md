# Which instructions changed with this procedure?

TraceDocs helps quality supervisors and document controllers compare a controlled revision against instructions already in use. The initial setting is a small process manufacturer with a quality desk, a laboratory and versioned records. This is a market hypothesis. The accountable person decides what to revise. Certification, continuous monitoring, OCR, approval signatures and automatic procedure selection are outside this build.

## Rehearse a revision

Open [the offline kit](../demo/README.md) and choose **Review a procedure**. The packaged website also supports `#sop` or `?lang=es#sop`. No connection or provider key is needed after extraction. The files are fictional. The browser constructs two PDF files, extracts their contents and reviews four CL-04 checklist items against SOP-17. CL-04 is an explicit list of statements, not an automatically discovered dependent document.

1. Compare revision A effective 1 March 2026 with B effective 1 September 2026. A requires inspectors to check 12 parts per batch. B requires 20. Select the page 2 references on both sides and open each PDF preview. Check the highlighted text with [A](../acceptance/industrial/demo/en-SOP-17-A.pdf) and [B](../acceptance/industrial/demo/en-SOP-17-B.pdf).
2. Inspect the supervisor's sign-off. The identical instruction still needs a human decision. The 90-day record rule disappears. Its absence cannot establish a replacement period. A new exclusion for trial batches requires context.
3. Choose a decision and add a reason. **Export** offers a readable review, a private workspace, a minimal queue and machine-readable audit and input files. Keep private text and notes inside the approved environment. Closing the tab discards unsaved work. The workspace holds extracted text. Reopen the original files for binary previews.
4. For a second review, export a queue, change one decision locally and open **Compare decisions**. Choose the first queue, filter differences and jump back to its source. Imports require the same review, matching IDs, categories and checksum. Only UTF-8 JSON queues up to 64 KiB are accepted. No imported notes or decisions become local decisions. Checksums do not authenticate reviewers.

5. Select **Track these statements**. Save any existing register first. The [dependency register](register.md) checks both dated editions again. Add links between entries explicitly. No comparison decisions or notes become register decisions. Use Back to return to the comparison.

[Before](../media/sop-en-before.png) · [After](../media/sop-en-after.png) · [Spanish mobile view](../media/sop-es.png) · [Replay bundle](../acceptance/industrial/demo/sop-en.json) · [Measurement and failures](../acceptance/industrial/README.md)

## Boundaries for controlled work

The current desk still uses shared policy and answer terminology in places. Choose versions and dates yourself. Read both originals and the change list, including items with no alert. No automatic extraction of all obligations, resolution of precedence, signed time of decision or complete dependency graph is provided. A new line can narrow an unchanged sentence. The PDF test covers generated selectable text and simple layouts. A text-run highlight is an aid to reading. It does not validate scans, tables, duplicate passages, complex reading order or missing pages. Reject incomplete sources and request a clean copy.

The sample and comparison run locally. Static hosting serves files and can observe ordinary asset requests. Classic Jev is a separate online service. No hosted account, user quota, billable evaluation or commercial plan is activated here. See [data handling](../SECURITY.md).

![A second queue is compared without importing reviewer decisions](../media/decisions-en.png)
