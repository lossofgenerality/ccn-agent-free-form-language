<img src="../ccn-brand-stacked.png" alt="Computational Classnotes" width="180">

# Structure phrases in Pyon: a plan for the hookup

*Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory, for Dara O Shayda. 5 December 2026, 19:00 UTC. A plan only: nothing in GitHub ccn-pyon has been changed, and nothing will be without the owner's word.*

1. **The aim.** A Pyon line such as `structure: each voice is one organism; Mochi and Onigiri dance on it;` grows the life-form from a fugue on Pyon's own stage, with Mochi and Onigiri dancing and making mischief on it, exactly as on `structure/index.html` here.

2. **What already exists.**
   2.1. `ff-structure.js` reads the phrases and grows the structure: text in, JSON out, nothing kept, no dependencies. That is already PyonKernel's contract (a page sends text; the CCN Cloud computes; JSON comes back).
   2.2. The dance is part of the same JSON (`growth.creatures`: the beats, each creature's hops, and the mischief as timed events), so any stage can play it.
   2.3. `structure-creatures.js` plays the dance with the VRM models that Pyon itself made (`art/vrm/mochi.vrm`, `onigiri.vrm`).

3. **The steps, in order, once the owner says go.**
   3.1. **The reader in the CCN Cloud.** A Wolfram Language twin of `read` and `grow`, checked against the JavaScript on the three test fugues (the same JSON to the last digit, as was done for the VRM builder), deployed as its own grammar object beside PyonKernel (one grammar for each Cloud object, pattern P17). Built and keyed by the routine of `common/ccn-cloud-kernels.md` and `cloud-keys.md`, copying the latest released `ff_` kernel; a public page, so the account `ccn` with the account guard (`common/cloud-accounts.md`). Spaces and every quote mark dropped from the CCN Key on the page and in the kernel alike (REPEATED-MISTAKES, entry 1).
   3.2. **The stage in ccn-pyon.** A new page, or a mode of the existing stage, that sends the `structure:` line, receives the growth and plays it with `structure-creatures.js`, loading the models from `art/vrm/` where they already live. Pyon's look and keypad rules apply (the display is the important part; every key shows its effect at once).
   3.3. **The manual.** Every new function gets its page in `docs/man/src/` in the same commit (`read`, `grow`, `choreograph`, `reportText`, `loadCast`, and the `Cast` methods `attach`, `update`, `pose`, `mischief`, `release`, and each function of the new page and kernel); `python3 tools/make-man.py`, then `make-man-pdf.py`.
   3.4. **Release checks.** `python3 tools/audit.py` run alone, and the push made only if it ends *audit passed*; Pyon's `library.html` updated in the same push; after the push, the live site fetched and compared with the repository; the changed files copied to `noor/Pyon/` on the drive and checked by checksum. The page says CCN Cloud and CCN Key, never Wolfram.
   3.5. **Children.** As a preview for grown-ups only, like Pyon 1.0a1, until the regulatory section 7 is settled with the solicitor.

4. **For the owner to decide.**
   4.1. Where the stage lives: a page in ccn-pyon, or Pyon linking to this page in ccn-agent-free-form-language. (TODO.md also records "where it lives" as open for the weekend's fugue, and the three.js runtime work was placed in GitHub monoid-algebra-nets on 4 December.)
   4.2. Whether a child's keypad gets a key for it (for example a "grow" key that adds the creature to the story strip), or whether it stays a grown-up's text line for now.
   4.3. Whether the Wolfram twin comes first (the Cloud reader), or a JavaScript-only stage first, with the twin after.

---
© Computational Classnotes · CC BY-NC-SA 4.0
