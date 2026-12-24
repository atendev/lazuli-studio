# 157: scope page on window corners

Commit gate: commit (master run, no question asked). Audit: APPROVE, round 2, single mode (opus) 9. Gemini skipped (weekly quota used up), GPT skipped (Copilot credits 17 <= 20).

| Question | Options | Choice | Who | 
|---|---|---|---|
| What should the Edge row say? | Keep square; rounded as in the design system | Rounded 12px with the inset hairline, square without a compositor, both gone when maximised or full screen, link to layout.md Window edge | main thread |
| layout.md called the pre-074 look "v0.1.0" (round 1, minor) | Decline; reword | Reworded two sentences to "Before 074 the app", since v0.1.0 has the 074 corners | council seat raised, main thread fixed |
| The draft v0.1.0 (tag at 92d8455) predates the square-corner fix from 154 (round 1, minor) | Note it on the scope page; leave the page on current design | Declined: the ticket names the design system as current wording. Recutting the draft is the user's call | council seat raised, main thread declined |

For the user: publishing the current draft v0.1.0 as is would ship rounded corners without a compositor, so black corners there. The square-corner sentence holds only for a build that includes 154.
