# Judge: a contract earns its place in the graph

Norm CT-J01. The check reads the suite and the relations; whether the contract should exist is a judgement (contract
graph, rules R4 and R6, judged in the specification contour).

**Who judges.** A model action of the specification contour, or the reviewer of the change.

**When.** On a new contract, and on a change of its surface or of what it follows.

**What the judge looks at.**

1. Two real followers exist or are written in the same change; a contract with one follower stays a pointer (R4).
2. It does not reduce to another: if its surface is another contract's plus more, it is an extension of it; if it is
   two contracts' surfaces, it is a bundle of them (R6).
3. Each case proves one sentence of the brief, and every sentence of "Gives" that a follower must keep has a case.
4. An optional operation is a case with `needs`, not a new contract.

**Result.** "holds", or "violated: which rule, the contract it reduces to or the sentence without a case".
