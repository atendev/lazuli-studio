# 078 contrast checks

WCAG 2 relative-luminance ratios for the new colour pairs in the `[data-proposal="078"]` block. Translucent tokens are composited over the surface named in the row before the ratio is taken. Text pairs need 4.5:1, the scrollbar thumb (a non-text graphic) needs 3:1.

| Theme | Pair | Ratio |
|---|---|---|
| light | danger-hover label | 8.66:1 |
| light | danger-hover label | 8.66:1 |
| dark | danger-hover label | 8.97:1 |
| light | text-disabled on bg-disabled over raised gray-0 | 4.95:1 |
| light | text-disabled on bg-disabled over canvas gray-50 | 4.64:1 |
| light | text-disabled on bg-disabled over sidebar gray-100 | 4.39:1 |
| light | text-disabled on menu-item-active over raised gray-0 | 4.55:1 |
| light | text-disabled on menu-item-active over canvas gray-50 | 4.28:1 |
| light | text-disabled on menu-item-active over sidebar gray-100 | 4.07:1 |
| dark | text-disabled on bg-disabled over raised #23262c | 4.89:1 |
| dark | text-disabled on bg-disabled over canvas gray-900 | 5.91:1 |
| dark | text-disabled on bg-disabled over page gray-850 | 5.48:1 |
| dark | text-disabled on bg-disabled over sidebar gray-950 | 6.13:1 |
| dark | text-disabled on menu-item-active over raised #23262c | 4.41:1 |
| dark | text-disabled on menu-item-active over canvas gray-900 | 5.25:1 |
| dark | text-disabled on menu-item-active over page gray-850 | 4.90:1 |
| dark | text-disabled on menu-item-active over sidebar gray-950 | 5.54:1 |
| light | text-primary on search-current over page | 10.62:1 |
| light | text-primary on search over page | 12.68:1 |
| dark | text-primary on search-current over page | 5.22:1 |
| dark | text-primary on search over page | 6.17:1 |
| light | scrollbar thumb #80868f on page gray-0 | 3.67:1 |
| light | scrollbar thumb #80868f on canvas gray-50 | 3.45:1 |
| light | scrollbar thumb #80868f on sidebar gray-100 | 3.27:1 |
| dark | scrollbar thumb #6a707b on page gray-850 | 3.36:1 |
| dark | scrollbar thumb #6a707b on canvas gray-900 | 3.57:1 |
| dark | scrollbar thumb #6a707b on sidebar gray-950 | 3.70:1 |
| dark | scrollbar thumb #6a707b on raised #23262c | 3.04:1 |

Disabled text sits under 4.5:1 on some surfaces. WCAG 1.4.3 exempts inactive controls; the token stays above 4:1 everywhere.
