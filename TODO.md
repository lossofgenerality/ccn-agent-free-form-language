# To do

Top of the list first.

## 1. Base model and specialisation layer: what each agent gets and what we must add (top priority, Dara, 5 December 2026)

The language in general, and every free-form agent in particular, must say plainly which abilities come from the agent's base model and which come from the layer CCN adds on top of it. The creature voices showed the split clearly: the base model brings the language, general knowledge, the turn-taking of a conversation, ordinary politeness, and a size that runs on our own machine; the small trained layer (a LoRA adapter, 0.5% of the model) brings only the voice, the register, the running jokes and the habit of saying it is AI. See the Creature Voices paper, §2.3: https://lossofgenerality.github.io/ccn-voice-training/paper/#paper

What to do:

1. **The language.** Add a section to `drafts/06_Design_specification.md`, next to `uses model:`, that names the two layers and what a script may expect from each: what the base model is relied on for, and what the agent's own layer (script rules, knowledge, adapters, the agent's own nets of draft 8) must supply.
2. **Each agent.** Every agent's script states, in a short block, what it takes from its base model and what its own layer adds, and what it must never take from the base model unchecked (facts about CCN, prices, promises, names).
3. **The kernel.** The compiler and `AgentKernel` (draft 7) check that each rule the kernel enforces belongs to CCN's layer, not to the base model's good behaviour: honesty about being AI, refusals and limits are enforced by CCN, whatever the base model would do on its own.
4. **Tests.** For each agent, a test that runs the base model alone and with the agent's layer on the same questions, so the split is measured, not assumed (as in the Creature Voices scorecard).
5. **Changing the base model.** What must be re-tested when an agent's base model is replaced or updated.

Base models are not named in this repository without Dara's permission.
