# Judge: a contour is the life cycle people live

Norm CNT-J01.

**Who judges.** A model action of the automation that moves the package, or the reviewer of the change.

**When.** On a new contour, and on a change of its phases or of the exits of its phases.

**What the judge looks at.**

1. Are the phases the ones the people who move these records would name, in their order, and not a generic
   todo, doing, done where the trade has its own steps?
2. Does every phase but the last ones have an exit, and can a record that went wrong get out (rejected, paused,
   back a step)?
3. Does a move that needs a person's decision carry a gate (`gate: person`), and only such a move?
4. Is each `doneWhen` a sentence a reader can check against the record?

**Result.** "holds", or "violated: what, where, and the change that would make it hold".
