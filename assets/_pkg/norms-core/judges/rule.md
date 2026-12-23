# Judge: a rule says one checkable thing

Norm NS-J01.

**Who judges.** A model action of the automation that moves the package, or the reviewer of the change.

**When.** On a new rule page, and on a change of its `requirement`, `level` or `enforcers`.

**What the judge looks at.**

1. Is `requirement` one sentence that a check, a hook, a sensor or a reader can answer with yes or no, and not a
   wish ("should be good", "important")?
2. Does the level fit the cost of a break: MUST for what must never happen, SHOULD for what needs a written reason to
   skip, MAY for a choice?
3. Does `because` give a reason a person would accept, not a repeat of the requirement?
4. Does the named enforcer watch exactly what the requirement says, no more and no less?

**Result.** "holds", or "violated: what, where, and the change that would make it hold".
