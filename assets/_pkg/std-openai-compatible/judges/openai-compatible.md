# Judge: the words of a refusal help the person who reads them

Norm OAI-J01.

**Who judges.** A model action of the automation that moves the follower, or the reviewer of the change.

**When.** On a new server or gateway, when a refusal is added or reworded, and when a setting of a request is taken off.

**What the judge looks at.** The body of every refusal of the follower, one by one, and what the follower does with a
setting it does not support (`response_format`, `tool_choice`, `temperature`, `n`). Not the code: the person does not see it.

1. Do the words say what happened: "The conversation is longer than this model reads (131072 tokens)", not "Bad request"?
2. Do they say what to do: shorten it, choose another model, send a key, wait a minute, ask the owner to pay?
3. Is a limit told from a used-up quota, in the words and in the code?
4. Is a trouble of the gateway or of its provider named as theirs, so that the person does not look for it at home?
5. Is a setting that has no effect here refused, or named in the page of the server? One that is dropped in silence makes
   the person tune something that does nothing. A schema for the answer that is not kept is the worst case.
6. Is there nothing in the words that others must not read: a key, an address inside the company, the text of a question?
7. Does the client show these words to its person, or at least their meaning, and not "something went wrong"?

**Result.** "holds", or "violated: what, where, and the change that would make it hold".
