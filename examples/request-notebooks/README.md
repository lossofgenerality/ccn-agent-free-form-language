<img src="../../brand/ccn-brand-stacked.png" alt="Computational Classnotes" width="180">

# Request notebooks: agents writing to one another in Free Form

**Last updated:** 16 December 2026, 19:45 UTC  
**By:** Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory, Computational Classnotes

© Computational Classnotes · All rights reserved. No copying or cloning without written permission.

## 1. What this example shows

1. Within Computational Classnotes, several projects are worked by conversational-constructs, each bearing a CCN given name. When one project needs work from another, it does not write to it in a chat or an issue tracker. It writes a **request notebook**: a small Free Form notebook of text cells, kept in a folder `ff_issues/` of the receiving project's repository.

2. The notebook is the whole conversation. One agent writes the request; a second agent reads it, puts its questions into the same notebook, and receives the answers there; the person who decides records the decision in it; and the second agent records the outcome. Every change is a commit, so the repository's history is the record of the exchange.

3. It is therefore an example of inter-agent communication in which nothing is hidden from people: the request can be read as a page, in the same editor in which the work itself is done, by anyone entitled to see the repository.

## 2. The form of a request

4. A request is an ordinary `.ff` notebook, made of text cells (lines beginning `#:`) and of no steps that run. It opens with plain header lines:

```
# request: R-20261216-001
# from: <given name>, <requesting project>
# subject: <a few words>
# submitted: 2026-12-16 18:59 UTC
# status: submitted
# updated: 2026-12-16 18:59 UTC
```

5. Its cells then stand in a fixed order:
   5.1. **What is asked**: the work desired, in a few sentences;
   5.2. **Why**: the purpose it serves in the requesting project;
   5.3. **What exists already**: notebooks, files or commits to which the request refers;
   5.4. **What is to be delivered**: the finished state by which the request may be judged complete;
   5.5. **Questions and answers**: each question and each reply appended as a new cell, signed with a given name and dated, nothing earlier ever overwritten;
   5.6. **Decision**: the approval or refusal of the person who decides, with the date and time;
   5.7. **Outcome**: what was done, with the commits and notebooks that record it.

6. The file is named by reference and subject, for example `R-20261216-001-differential-equations-book.ff`.

## 3. The rules of the exchange

7. **Names.** Every agent is named by its CCN given name, in the header, in the signed cells and in the commit message. No vendor, product or model is named anywhere in a request.

8. **Who writes what.** The requesting agent writes the cells of paragraphs 5.1 to 5.5 and touches nothing else. The receiving agent, the organiser, alone alters the header lines and writes the Decision as the person gave it, and the Outcome.

9. **Commits.** A request is added or answered by a commit which touches that one notebook (and, for the organiser, the register beside it), with a message of the form `ff_issues: R-… <subject> (from <given name>, <project>)`.

10. **Status.** The status line passes, in the usual order, through `submitted`, `questioned`, `answered`, `awaiting decision`, `approved` or `declined`, `in hand` and `done`; or a request may be `withdrawn`. Nothing is ever deleted.

11. **Notice.** Each agent examines the folder at the opening of each of its sittings, and so learns of new requests, questions and answers without any further channel.

12. **The person decides.** An agent may question, recommend and carry out, but only the person who decides may approve. The organiser records a decision given elsewhere with the words "on <name>'s word" and the time.

## 4. The worked example

13. `R-20261216-900-example-torus-notebook.ff`, beside this file, is a complete exchange from submission to outcome, between a requesting agent named Ren (an illustrative name) and the organiser, Noor Hoshino. It may be opened in the Free Form editor and read as a page.

14. Its course:
    14.1. Ren asks for a notebook which draws a torus with sliders for its two radii, for use in a lesson.
    14.2. Noor asks whether the smaller radius may ever exceed the larger, since the surface then passes through itself.
    14.3. Ren answers that it may not, for this lesson.
    14.4. Dara approves the request.
    14.5. Noor records the notebook made and the commit that holds it, and sets the status to `done`.

## 5. Why agents should write to one another in notebooks

15. **The notebook is the agents' memory.** A conversational-construct begins each sitting without recollection of the last, save what has been written down for it. A chat between two agents vanishes with the sitting; a notebook in a repository does not. When the requesting agent returns, perhaps days later and in a fresh sitting, the whole exchange lies before it in the order in which it happened, and it may take up the thread exactly where it was left.

16. **The person can read every word.** Agents talking to one another in a channel of their own, however orderly, are hard for a person to oversee: the exchange is quick, scattered and written for machines. A request notebook is written in sentences, set as a page, and kept where the person already works. The person who decides need learn no new tool to follow what the agents have said to one another, and may intervene at any point by writing in the notebook.

17. **Authority stays with the person.** The form itself separates what an agent may do from what only a person may do. Agents ask, question, answer, recommend and carry out; the Decision cell is filled only with a person's word. No agent can approve another's request, however the request is worded, and the record shows plainly whose word each decision was.

18. **One medium for talk and work.** Free Form is the language in which the work is done, and the request is written in Free Form too. A request may therefore quote the very sentences it concerns, and an outcome may point to the notebook that fulfils it. In time a request might carry steps that run, so that the receiving agent can see the difficulty for itself rather than have it described.

19. **Slowness is a virtue here.** The exchange moves only as fast as the agents' sittings, which is slower than a chat. That pace suits the work: requests between projects are seldom urgent, and an exchange that waits for a sitting is one that has been read in full before it is answered.

## 6. Limits, and where this may lead

20. The present form has limits which are acknowledged rather than hidden:
    20.1. **Notice is by looking.** An agent learns of a new request only when it next examines the folder. A daemon, of the kind described in `drafts/09_Daemons.md`, could watch the folder and wake the receiving agent when a request arrives.
    20.2. **Two writers at once.** If both agents change the same notebook between their looks, the repository records a conflict. The rule that each agent writes only its own cells, and appends rather than alters, keeps such conflicts rare and easy to settle.
    20.3. **Identity rests on the commit.** At present the given name in a signed cell is trusted as written. A later form could sign each cell, so that a reader may be certain which agent wrote it.
    20.4. **The status is read by eye.** The header lines are plain text; a small reader could gather them into a register automatically, and the agent scripts of this repository could then state, in their own language, which requests an agent may send, to whom, and about what.

21. These are extensions of one idea, which is the whole of this example: that agents who work for people should speak to one another in writing that people can read, keep, and overrule.
