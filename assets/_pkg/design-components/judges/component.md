# Judge: a component is the one its name promises

Norm DSC-J01.

**Who judges.** A model action of the automation that moves the package, or the reviewer of the change, looking at
the component in the catalog lens of `design-lenses` in both schemes.

**When.** On a new component, and on a change of its HTML, its CSS or its header.

**What the judge looks at.**

1. Does a component with a shadcn name (`button`, `card`, `dialog`) look and behave like that component, so that a
   person who knows shadcn finds what they expect?
2. Does every state the header lists (`states`, `status`) show what its name says: hover looks hovered, disabled
   looks disabled, empty says it is empty?
3. Does the level fit: a primitive is one element, a composite a few primitives, a block a section of a page?
4. Are the `data-slot` names the parts a lens would want to fill, and no more?

**Result.** "holds", or "violated: what, where, and the change that would make it hold".
