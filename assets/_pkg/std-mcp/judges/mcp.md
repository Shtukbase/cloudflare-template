# Judge: the tools can be used by somebody who never saw them

Norm MCP-J01.

**Who judges.** A model action of the automation that moves the follower, or the reviewer of the change.

**When.** On a new server, and when a tool is added, renamed or described anew. A client alone needs no judge.

**What the judge looks at.** Only what `tools/list` gives, because that is all an agent sees.

1. Does each description say what the tool does, when to take it and when to take another one? "Manages records" does not.
2. Is each argument clear without the code: its unit, its format, an example where the format is not obvious, and what
   is left out by default?
3. Does a tool that changes, sends or deletes something say so in its description, and is `readOnlyHint` true only
   where nothing changes?
4. Does the text of a failure tell the agent what to do next ("numbers has to be a list of numbers"), without a stack
   trace, a path on the server or a secret?
5. Are there two tools that an agent cannot tell apart? Is the list short enough to be read whole, or is there a search?
6. Do names and descriptions come from us? A description taken from a record or from another server is somebody else's
   text and can carry instructions.

**Result.** "holds", or "violated: what, where, and the change that would make it hold".
