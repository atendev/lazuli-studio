"""Inline design-system/tokens.css and the logo into preview/index.html.

The page shows light and dark side by side, so the theme selectors are rewritten
to .lz-light and .lz-dark scopes and the prefers-color-scheme blocks are dropped.
The page is the 074 before/after comparison and keeps its own copy of the pre-074 values, so
do not rebuild it now that 074 is in tokens.css: the Before side would pick up the new values.
"""

import base64
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = HERE / "index.html"
TOKENS = HERE.parent / "tokens.css"
LOGO = HERE.parent / "logo" / "lazuli-logo.svg"


def drop_block(css: str, opener: str) -> str:
    while (start := css.find(opener)) != -1:
        depth, i = 0, css.index("{", start)
        while True:
            depth += {"{": 1, "}": -1}.get(css[i], 0)
            i += 1
            if depth == 0:
                break
        css = css[:start] + css[i:]
    return css


def scoped_tokens() -> str:
    css = drop_block(TOKENS.read_text(), "@media (prefers-color-scheme: dark)")
    css = css.replace(':root[data-theme="dark"]', ".lz-dark")
    return css.replace(':root[data-theme="light"]', ".lz-light")


def splice(page: str, start: str, end: str, body: str) -> str:
    pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    return pattern.sub(lambda _: f"{start}\n{body}\n{end}", page, count=1)


def main() -> None:
    logo = base64.b64encode(LOGO.read_bytes()).decode()
    page = PAGE.read_text()
    page = splice(page, "/* tokens:start */", "/* tokens:end */", scoped_tokens().strip())
    page = splice(
        page,
        "/* logo:start */",
        "/* logo:end */",
        f':root {{ --logo: url("data:image/svg+xml;base64,{logo}"); }}',
    )
    PAGE.write_text(page)


if __name__ == "__main__":
    main()
