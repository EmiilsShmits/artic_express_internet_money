Turn the finding into ways the owner can get it done. Use the owner's answers: what the website is built with, who changes it, and any facts they gave.

Return:
- `summary`: one sentence saying what will be different for a customer once this is done.
- `yourself`: how the owner does it alone. `minutes`: an honest estimate. `steps`: 2 to 6 short steps, in order, naming the menus of the website tool the owner said they use (if they don't know the tool, describe what to look for). `readyText`: the exact words to paste or send, in the language of the business's own page, or an empty string if no text is needed.
- `tool`: `fits` is true only when the fix is a change to the owner's own website that a website builder could make (a new section, a page, a clearer layout, a form). It is false for fixes outside the website, such as correcting a directory listing or a social profile. When it fits, `prompt` is a complete brief for an AI website builder: what to build, the exact text to show, and what must stay as it is. Otherwise an empty string.
- `handOver`: for an owner who wants someone else to do it. `who`: the right person or place to send it to (their web person, the directory's support, their booking tool's support). `message`: a short, polite message the owner can send as it is, saying what to change, where, and what "done" looks like.
